import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { HydratedDocument, Model } from 'mongoose';
import { ReportDto, ReviewDto } from './dto';
import { distinct, refreshRating } from './migrations';
import { ListingComment, ListingCommentDocument, Order, OrderDocument, Product, ProductDocument, Report, ReportDocument, Review, ReviewDocument } from './schemas';
import { ShopService } from './shop.service';

const VISIBLE = { $ne: 'hidden' };
/** Public name of a user: the first letter only, because the email address is private. */
const shortName = (userId: string) => `${userId[0]}***`;
const isDuplicate = (error: unknown) => (error as { code?: number }).code === 11000;

/** Reviews, comments, likes and reports of listings. */
@Injectable()
export class FeedbackService {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<ProductDocument>,
    @InjectModel(Order.name) private readonly orders: Model<OrderDocument>,
    @InjectModel(Review.name) private readonly reviewModel: Model<ReviewDocument>,
    @InjectModel(ListingComment.name) private readonly comments: Model<ListingCommentDocument>,
    @InjectModel(Report.name) private readonly reports: Model<ReportDocument>,
    private readonly shop: ShopService,
  ) {}

  // ---------- reviews ----------

  async reviews(productId: string) {
    await this.shop.published(productId);
    const rows = await this.reviewModel.find({ productId, status: VISIBLE }).sort({ createdAt: -1 }).limit(50).lean().exec();
    return rows.map((r) => ({ id: String(r._id), author: shortName(r.userId), rating: r.rating, title: r.title ?? '', body: r.body, createdAt: r.createdAt }));
  }

  private async bought(userId: string, productId: string) {
    return Boolean(await this.orders.exists({ userId, status: 'paid', 'lines.productId': productId }));
  }

  async review(userId: string, productId: string, dto: ReviewDto) {
    await this.shop.published(productId);
    if (!(await this.bought(userId, productId))) throw new ForbiddenException('Only customers who bought this product can review it');
    try {
      await this.reviewModel.create({ userId, productId, ...dto });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('You already reviewed this product');
      throw error;
    }
    await this.refresh(productId);
    return this.reviews(productId);
  }

  async updateReview(userId: string, id: string, dto: ReviewDto) {
    const review = await this.own<Review>(this.reviewModel, userId, id, 'review');
    review.set({ rating: dto.rating, body: dto.body, title: dto.title ?? '' });
    await review.save();
    await this.refresh(review.productId);
    return this.reviews(review.productId);
  }

  async deleteReview(userId: string, id: string) {
    const review = await this.own<Review>(this.reviewModel, userId, id, 'review');
    await review.deleteOne();
    await this.reports.deleteMany({ targetId: id }).exec();
    await this.refresh(review.productId);
    return { deleted: true };
  }

  refresh(productId: string) { return refreshRating({ products: this.products, reviews: this.reviewModel }, productId); }

  // ---------- comments ----------

  async listComments(productId: string) {
    await this.shop.published(productId);
    const rows = await this.comments.find({ productId, status: VISIBLE }).sort({ createdAt: -1 }).limit(100).lean().exec();
    return rows.map((c) => ({ id: String(c._id), author: shortName(c.userId), body: c.body, createdAt: c.createdAt }));
  }

  async comment(userId: string, productId: string, body: string) {
    await this.shop.published(productId);
    await this.comments.create({ userId, productId, body });
    return this.listComments(productId);
  }

  async updateComment(userId: string, id: string, body: string) {
    const comment = await this.own<ListingComment>(this.comments, userId, id, 'comment');
    comment.body = body;
    await comment.save();
    return this.listComments(comment.productId);
  }

  async deleteComment(userId: string, id: string) {
    await (await this.own<ListingComment>(this.comments, userId, id, 'comment')).deleteOne();
    await this.reports.deleteMany({ targetId: id }).exec();
    return { deleted: true };
  }

  private async own<T extends Review | ListingComment>(model: Model<any>, userId: string, id: string, what: string) {
    const found = (await model.findById(id).exec()) as HydratedDocument<T> | null;
    if (!found) throw new NotFoundException(`This ${what} does not exist`);
    if (found.userId !== userId) throw new ForbiddenException(`Only the author can change this ${what}`);
    return found;
  }

  // ---------- likes and reports ----------

  async toggleLike(userId: string, productId: string) {
    await this.shop.published(productId);
    const keep = { timestamps: false };
    const added = await this.products.updateOne({ _id: productId, likes: { $ne: userId } }, { $addToSet: { likes: userId } }, keep).exec();
    if (!added.modifiedCount) await this.products.updateOne({ _id: productId }, { $pull: { likes: userId } }, keep).exec();
    const listing = await this.products.findById(productId, { likes: 1 }).lean().exec();
    return { liked: Boolean(added.modifiedCount), likeCount: listing?.likes?.length ?? 0 };
  }

  /** What the page needs to know about this user and this listing. */
  async mine(userId: string, productId: string) {
    const [listing, review, comments, canReview] = await Promise.all([
      this.products.findOne({ _id: productId, likes: userId }, { _id: 1 }).lean().exec(),
      this.reviewModel.findOne({ productId, userId }, { rating: 1, title: 1, body: 1, status: 1 }).lean().exec(),
      distinct(this.comments, '_id', { productId, userId }),
      this.bought(userId, productId),
    ]);
    return { liked: Boolean(listing), review, commentIds: comments, canReview: canReview && !review };
  }

  /** Everything this user wrote, for the profile page. */
  async activity(userId: string) {
    const [reviews, comments] = await Promise.all([
      this.reviewModel.find({ userId }).sort({ createdAt: -1 }).limit(50).lean().exec(),
      this.comments.find({ userId }).sort({ createdAt: -1 }).limit(50).lean().exec(),
    ]);
    const listings = await this.products.find({ _id: { $in: [...reviews, ...comments].map((x) => x.productId) }, status: 'published' }, { name: 1 }).lean().exec();
    const names = new Map(listings.map((l) => [String(l._id), l.name]));
    const add = <T extends { productId: string }>(x: T) => ({ ...x, listing: names.get(x.productId) ?? null });
    return { reviews: reviews.map(add), comments: comments.map(add) };
  }

  async report(reporterId: string, { kind, targetId, reason }: ReportDto) {
    const target = kind === 'review'
      ? await this.reviewModel.findOne({ _id: targetId, status: VISIBLE }).lean().exec()
      : await this.comments.findOne({ _id: targetId, status: VISIBLE }).lean().exec();
    if (!target) throw new NotFoundException(`This ${kind} does not exist`);
    if (target.userId === reporterId) throw new ConflictException('You cannot report yourself');
    try {
      await this.reports.create({ kind, targetId, reporterId, reason });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('You already reported this');
      throw error;
    }
    return { message: 'Thank you. Our team will look at it.' };
  }
}

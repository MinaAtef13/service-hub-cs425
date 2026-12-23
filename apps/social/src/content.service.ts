import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import { FilterQuery, Model } from 'mongoose';
import { checkImage } from './check-image';
import { ContentDto, ContentQuery, ManageContentQuery, UpdateContentDto } from './dto';
import { NotificationsClient } from './notifications.client';
import { once } from './once';
import { Content, ContentDocument, Post, PostDocument } from './schemas';
import { seedSocial } from './seed';

const HISTORY_LENGTH = 50;
/** Not needed in lists, and internal. */
const PUBLIC_LIST = { image: 0, body: 0, history: 0, authorId: 0 } as const;
const slugOf = (title: string) => title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'content';

@Injectable()
export class ContentService implements OnModuleInit {
  constructor(
    @InjectModel(Content.name) private readonly content: Model<ContentDocument>,
    @InjectModel(Post.name) private readonly posts: Model<PostDocument>,
    private readonly notifications: NotificationsClient,
  ) {}

  async onModuleInit() {
    const seed = async () => {
      await Promise.all([this.content.init(), this.posts.init()]); // the unique index must exist before the first insert
      await seedSocial(this.content, this.posts);
    };
    if (process.env.SEED_FORCE === 'true') await seed();
    else if (process.env.SEED_DEMO === 'true') await once(this.content.db, 'demo-1', seed);
  }

  // ---------- public ----------

  async list(query: ContentQuery | ManageContentQuery, publicOnly = true) {
    const filter: FilterQuery<ContentDocument> = {};
    const status = publicOnly ? 'published' : (query as ManageContentQuery).status;
    if (status) filter.status = status;
    if (query.kind) filter.kind = query.kind;
    if (query.featured) filter.featured = query.featured === 'true';
    if (query.q?.trim()) {
      const text = { $regex: query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      filter.$or = [{ title: text }, { summary: text }];
    }
    const [page, limit] = [query.page ?? 1, query.limit ?? 10];
    const [items, total] = await Promise.all([
      this.content.find(filter, publicOnly ? PUBLIC_LIST : { image: 0, body: 0 }).sort(publicOnly ? { publishedAt: -1, _id: -1 } : { updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean().exec(),
      this.content.countDocuments(filter).exec(),
    ]);
    return { items: await this.withImages(items), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  private async withImages<T extends { _id: unknown; updatedAt: Date }>(items: T[]) {
    const ids = new Set((await this.content.find({ _id: { $in: items.map((i) => i._id) }, image: { $gt: '' } }, { _id: 1 }).lean().exec()).map((i) => String(i._id)));
    return items.map((i) => ({ ...i, imageUrl: ids.has(String(i._id)) ? `/social/public/content/${i._id}/image?v=${i.updatedAt.getTime()}` : null }));
  }

  async bySlug(slug: string) {
    const item = await this.content.findOne({ slug, status: 'published' }, { image: 0, history: 0, authorId: 0 }).lean().exec();
    if (!item) throw new NotFoundException('This page does not exist');
    return (await this.withImages([item]))[0];
  }

  /** The id cannot be guessed, so the picture of a draft can be shown in the preview without a token. */
  async image(id: string) {
    const item = await this.content.findById(id, { image: 1 }).lean().exec();
    const match = /^data:(image\/\w+);base64,(.+)$/.exec(item?.image ?? '');
    if (!match) throw new NotFoundException('There is no picture');
    return { type: match[1], data: Buffer.from(match[2], 'base64') };
  }

  // ---------- management ----------

  async one(id: string) {
    const item = await this.content.findById(id, { image: 0 }).lean().exec();
    if (!item) throw new NotFoundException('Content not found');
    return (await this.withImages([item]))[0];
  }

  async create(authorId: string, dto: ContentDto) {
    if (dto.image) checkImage(dto.image);
    const history = [{ at: new Date(), by: authorId, action: 'created' }];
    const slug = slugOf(dto.title);
    // A second page with the same title gets a short random ending.
    const free = (await this.content.exists({ slug })) ? `${slug}-${randomBytes(3).toString('hex')}` : slug;
    const created = await this.content.create({ ...dto, slug: free, authorId, history });
    return this.one(String(created._id));
  }

  async update(id: string, userId: string, dto: UpdateContentDto) {
    if (dto.image) checkImage(dto.image);
    const changes = Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined));
    await this.change(id, userId, `changed ${Object.keys(changes).join(', ') || 'nothing'}`, changes);
    return this.one(id);
  }

  /** The address stays the same when the title changes, so old links keep working. */
  private async change(id: string, by: string, action: string, changes: object, filter: object = {}) {
    const updated = await this.content.findOneAndUpdate(
      { _id: id, ...filter }, { $set: changes, $push: { history: { $each: [{ at: new Date(), by, action }], $slice: -HISTORY_LENGTH } } }, { new: true, runValidators: true, projection: { image: 0 } },
    ).lean().exec();
    if (!updated && !(await this.content.exists({ _id: id }))) throw new NotFoundException('Content not found');
    return updated;
  }

  async publish(id: string, userId: string, notify: boolean, authorization?: string) {
    const item = await this.change(id, userId, 'published', { status: 'published', publishedAt: new Date() }, { status: 'draft' });
    if (!item) throw new ConflictException('This content is already published');
    if (notify) await this.notifications.broadcast(item.title, `/news/${item.slug}`, authorization);
    return this.one(id);
  }

  async unpublish(id: string, userId: string) {
    if (!(await this.change(id, userId, 'unpublished', { status: 'draft', publishedAt: null }, { status: 'published' }))) throw new ConflictException('This content is not published');
    return this.one(id);
  }

  async remove(id: string) {
    const { deletedCount } = await this.content.deleteOne({ _id: id }).exec();
    if (!deletedCount) throw new NotFoundException('Content not found');
    return { deleted: true };
  }

  async stats() {
    const [published, drafts, posts, reportedPosts] = await Promise.all([
      this.content.countDocuments({ status: 'published' }), this.content.countDocuments({ status: 'draft' }), this.posts.countDocuments(), this.posts.countDocuments({ 'reports.0': { $exists: true } }),
    ]);
    return { published, drafts, posts, reportedPosts };
  }
}

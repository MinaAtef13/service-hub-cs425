import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { checkImage } from './check-image';
import { CreatePostDto } from './dto';
import { NotificationsClient } from './notifications.client';
import { Friendship, FriendshipDocument, Post, PostDocument } from './schemas';

const key = (email: string) => email.trim().toLowerCase();

@Injectable()
export class SocialService {
  constructor(
    @InjectModel(Post.name) private readonly posts: Model<PostDocument>,
    @InjectModel(Friendship.name) private readonly friendships: Model<FriendshipDocument>,
    private readonly notifications: NotificationsClient,
  ) {}

  // ---------- posts ----------

  /** Reports are only for staff, and hidden posts are shown to nobody else. */
  listPosts(q?: string, author?: string) {
    // Escaped, so the text is searched as it is and cannot inject a regular expression.
    const text = q?.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return this.posts.find({ hidden: { $ne: true }, ...(text ? { body: { $regex: text, $options: 'i' } } : {}), ...(author ? { authorId: author } : {}) }, { seedKey: 0 }).sort({ createdAt: -1 }).limit(50).lean().exec();
  }

  createPost(authorId: string, dto: CreatePostDto) {
    if (dto.image) checkImage(dto.image);
    return this.posts.create({ authorId, body: dto.body, image: dto.image || null });
  }

  private async ownPost(id: string, userId: string) {
    const post = await this.posts.findById(id).exec();
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId !== userId) throw new ForbiddenException('Only the author can change this post');
    return post;
  }

  async reportPost(id: string, userId: string, reason: string) {
    const post = await this.posts.findOne({ _id: id, hidden: { $ne: true } }, { authorId: 1 }).lean().exec();
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId === userId) throw new BadRequestException('You cannot report your own post');
    const added = await this.posts.updateOne({ _id: id, 'reports.by': { $ne: userId } }, { $push: { reports: { by: userId, reason } } }, { timestamps: false }).exec();
    if (!added.modifiedCount) throw new ConflictException('You already reported this post');
    return { message: 'Thank you. Our team will look at it.' };
  }

  /** Posts that were reported or are hidden, for the moderation page. */
  reportedPosts() {
    return this.posts.find({ $or: [{ 'reports.0': { $exists: true } }, { hidden: true }] }, {}).select('+reports -image -comments -likes').sort({ createdAt: -1 }).limit(100).lean().exec();
  }

  /** The decision answers all reports of the post. */
  async moderatePost(id: string, hidden: boolean) {
    const post = await this.posts.findByIdAndUpdate(id, { hidden, reports: [] }, { new: true, timestamps: false }).lean().exec();
    if (!post) throw new NotFoundException('Post not found');
    return { _id: post._id, hidden: post.hidden };
  }

  async updatePost(id: string, userId: string, body: string) {
    const post = await this.ownPost(id, userId);
    post.body = body;
    return post.save();
  }

  async deletePost(id: string, userId: string) {
    await (await this.ownPost(id, userId)).deleteOne();
    return { deleted: true };
  }

  async toggleLike(id: string, userId: string, authorization?: string) {
    const liked = await this.posts.findOneAndUpdate({ _id: id, likes: { $ne: userId } }, { $addToSet: { likes: userId } }, { new: true }).exec();
    if (liked) {
      if (liked.authorId !== userId) await this.notifications.notify(liked.authorId, `${userId} liked your post`, '/community', authorization);
      return liked;
    }
    const unliked = await this.posts.findByIdAndUpdate(id, { $pull: { likes: userId } }, { new: true }).exec();
    if (!unliked) throw new NotFoundException('Post not found');
    return unliked;
  }

  async comment(id: string, userId: string, body: string, authorization?: string) {
    const post = await this.posts.findByIdAndUpdate(id, { $push: { comments: { authorId: userId, body } } }, { new: true }).exec();
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId !== userId) await this.notifications.notify(post.authorId, `${userId} commented on your post`, '/community', authorization);
    return post;
  }

  /** The writer of a comment and the author of the post can delete it. */
  async deleteComment(id: string, commentId: string, userId: string) {
    const post = await this.posts.findById(id).exec();
    const comment = post?.comments.find((c) => String(c._id) === commentId);
    if (!post || !comment) throw new NotFoundException('Comment not found');
    if (comment.authorId !== userId && post.authorId !== userId) throw new ForbiddenException('You cannot delete this comment');
    return this.posts.findByIdAndUpdate(id, { $pull: { comments: { _id: commentId } } }, { new: true }).exec();
  }

  // ---------- friends ----------

  async friends(userId: string) {
    const me = key(userId);
    const all = await this.friendships.find({ $or: [{ from: me }, { to: me }] }).lean().exec();
    return {
      friends: all.filter((f) => f.status === 'accepted').map((f) => ({ id: String(f._id), email: f.from === me ? f.to : f.from })),
      incoming: all.filter((f) => f.status === 'pending' && f.to === me).map((f) => ({ id: String(f._id), email: f.from })),
      outgoing: all.filter((f) => f.status === 'pending' && f.from === me).map((f) => ({ id: String(f._id), email: f.to })),
    };
  }

  async requestFriend(userId: string, email: string, authorization?: string) {
    const [from, to] = [key(userId), key(email)];
    if (from === to) throw new BadRequestException('You cannot add yourself');
    try {
      await this.friendships.create({ pair: [from, to].sort().join('|'), from, to });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ConflictException('You are already friends or a request is pending');
      throw error;
    }
    await this.notifications.notify(to, `${from} sent you a friend request`, '/community', authorization);
    return this.friends(userId);
  }

  /** Only the person who received the request can accept it. */
  async accept(userId: string, id: string, authorization?: string) {
    const friendship = await this.friendships.findOneAndUpdate({ _id: id, to: key(userId), status: 'pending' }, { status: 'accepted' }).exec();
    if (!friendship) throw new NotFoundException('Friend request not found');
    await this.notifications.notify(friendship.from, `${key(userId)} accepted your friend request`, '/community', authorization);
    return this.friends(userId);
  }

  /** Rejects or cancels a request, or ends a friendship. */
  async remove(userId: string, id: string) {
    const me = key(userId);
    const removed = await this.friendships.findOneAndDelete({ _id: id, $or: [{ from: me }, { to: me }] }).exec();
    if (!removed) throw new NotFoundException('Friendship not found');
    return this.friends(userId);
  }

  async stats() {
    return { posts: await this.posts.countDocuments(), generatedAt: new Date().toISOString() };
  }
}

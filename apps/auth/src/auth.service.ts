import { BadRequestException, ConflictException, HttpException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { isValidObjectId, Model } from 'mongoose';
import { ChangePasswordDto, LoginDto, ResetDto, SignupDto, UpdateProfileDto } from './dto';
import { MailService } from './mail.service';
import { hashPassword, verifyPassword } from './passwords';
import { Captcha, CaptchaDocument, User, UserDocument } from './user.schema';

const CAPTCHA_AFTER_FAILURES = 3;
const RESET_MINUTES = 30;
const MAX_AVATAR_BYTES = 1_000_000;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const key = (email: string) => email.trim().toLowerCase();

@Injectable()
export class AuthService {
  private readonly jwt = new JwtService({ secret: process.env.JWT_SECRET || 'development-only-secret' });

  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel(Captcha.name) private readonly captchas: Model<CaptchaDocument>,
    private readonly mail: MailService,
  ) {}

  // ---------- login ----------

  async login(dto: LoginDto) {
    const account = await this.users.findOne({ email: key(dto.email) }).exec();
    if (!account) {
      // Demo login of the course project: any email that is not registered. Turn off with DEMO_LOGIN=false.
      if (process.env.DEMO_LOGIN === 'false' || dto.password !== 'password') throw new UnauthorizedException('Wrong email or password');
      return this.session(dto.email);
    }
    if (account.failedLogins >= CAPTCHA_AFTER_FAILURES) {
      if (!dto.captchaId || !dto.captchaAnswer) {
        throw new HttpException({ statusCode: 428, message: 'Too many failed logins: solve the CAPTCHA', captchaRequired: true }, 428);
      }
      await this.checkCaptcha(dto.captchaId, dto.captchaAnswer);
    }
    if (!(await verifyPassword(dto.password, account.passwordHash))) {
      await this.users.updateOne({ _id: account._id }, { $inc: { failedLogins: 1 } }).exec();
      throw new UnauthorizedException('Wrong email or password');
    }
    await this.users.updateOne({ _id: account._id }, { failedLogins: 0 }).exec();
    return this.session(account.email, account.sessionVersion);
  }

  /** The token expires after JWT_TTL_SECONDS (session timeout, one hour by default). */
  private async session(email: string, sessionVersion?: number) {
    const user = { id: email, email, role: 'member' };
    const expiresIn = Number(process.env.JWT_TTL_SECONDS) || 3600;
    return { accessToken: await this.jwt.signAsync({ ...user, sessionVersion }, { expiresIn }), user };
  }

  async verify(token: string): Promise<{ email: string }> {
    const invalid = new UnauthorizedException('Invalid or expired bearer token');
    const payload = await this.jwt.verifyAsync<{ email: string; sessionVersion?: number }>(token).catch(() => { throw invalid; });
    const account = await this.users.findOne({ email: key(payload.email) }, { sessionVersion: 1 }).lean().exec();
    // Tokens of accounts carry a version. Demo logins have no account and no version.
    if ((account ? account.sessionVersion ?? 0 : undefined) !== payload.sessionVersion) throw invalid;
    return payload;
  }

  // ---------- CAPTCHA ----------

  async newCaptcha() {
    const [a, b] = [randomInt(1, 20), randomInt(1, 20)];
    const challenge = await this.captchas.create({ answer: String(a + b), expiresAt: new Date(Date.now() + 5 * 60_000) });
    return { captchaId: String(challenge._id), question: `What is ${a} + ${b}?` };
  }

  private async checkCaptcha(id: string, answer: string) {
    // Every challenge works once, right or wrong.
    const challenge = isValidObjectId(id) ? await this.captchas.findByIdAndDelete(id).exec() : null;
    // Same idea as reCAPTCHA's test keys: automated tests may set a fixed answer, never in production.
    const testAnswer = process.env.NODE_ENV !== 'production' ? process.env.CAPTCHA_TEST_ANSWER : undefined;
    const valid = challenge && challenge.expiresAt.getTime() > Date.now()
      && (answer.trim() === challenge.answer || (!!testAnswer && answer.trim() === testAnswer));
    if (!valid) throw new BadRequestException('CAPTCHA answer is wrong or expired');
  }

  // ---------- accounts ----------

  async signup(dto: SignupDto) {
    await this.checkCaptcha(dto.captchaId, dto.captchaAnswer);
    const email = key(dto.email);
    try {
      await this.users.create({ email, name: dto.name.trim(), passwordHash: await hashPassword(dto.password) });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ConflictException('This email is already registered');
      throw error;
    }
    await this.mail.send(email, 'Welcome to ServiceHub', `Hello ${dto.name.trim()}, your ServiceHub account is ready.`);
    return this.session(email, 0);
  }

  async forgot(rawEmail: string) {
    const email = key(rawEmail);
    const token = randomBytes(32).toString('hex');
    const account = await this.users.findOneAndUpdate(
      { email }, { resetTokenHash: sha256(token), resetExpiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) },
    ).exec();
    if (account) {
      const site = process.env.WEB_URL || 'http://localhost:3004';
      await this.mail.send(email, 'Reset your ServiceHub password', `Open this link within ${RESET_MINUTES} minutes:\n${site}/reset-password?token=${token}`);
    }
    // Same answer either way, so nobody can find out which emails are registered.
    return { message: 'If this email is registered, a reset link was sent.' };
  }

  async reset(dto: ResetDto) {
    const account = await this.users.findOneAndUpdate(
      { resetTokenHash: sha256(dto.token), resetExpiresAt: { $gt: new Date() } },
      { passwordHash: await hashPassword(dto.password), resetTokenHash: null, resetExpiresAt: null, failedLogins: 0, $inc: { sessionVersion: 1 } },
    ).exec();
    if (!account) throw new BadRequestException('The reset link is invalid or expired');
    await this.mail.send(account.email, 'Your ServiceHub password was changed', 'If this was not you, reset your password now.');
    return { message: 'Password changed. You can log in now.' };
  }

  private async account(email: string) {
    const account = await this.users.findOne({ email: key(email) }).exec();
    if (!account) throw new NotFoundException('This is a demo login without a profile. Sign up to get one.');
    return account;
  }

  private view({ email, name, phone, bio, avatar }: User) {
    return { email, name, phone, bio, avatar };
  }

  async profile(email: string) {
    return this.view(await this.account(email));
  }

  async updateProfile(email: string, dto: UpdateProfileDto) {
    if (dto.avatar) checkAvatar(dto.avatar);
    const account = await this.account(email);
    account.set(Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined)));
    return this.view(await account.save());
  }

  async changePassword(email: string, dto: ChangePasswordDto) {
    const account = await this.account(email);
    if (!(await verifyPassword(dto.currentPassword, account.passwordHash))) throw new BadRequestException('Current password is wrong');
    account.passwordHash = await hashPassword(dto.newPassword);
    account.sessionVersion += 1;
    await account.save();
    await this.mail.send(account.email, 'Your ServiceHub password was changed', 'If this was not you, reset your password now.');
    // Every older session is over, so this one continues with a new token.
    return { message: 'Password changed.', ...(await this.session(account.email, account.sessionVersion)) };
  }

  /** Ends every session, this one included. */
  async logoutAll(email: string) {
    const account = await this.account(email);
    account.sessionVersion += 1;
    await account.save();
    return { message: 'You are logged out on every device.' };
  }

  /** Deletes the account and its profile. Orders, posts and messages stay in their own services. */
  async deleteAccount(email: string, password: string) {
    const account = await this.account(email);
    if (!(await verifyPassword(password, account.passwordHash))) throw new BadRequestException('Current password is wrong');
    await account.deleteOne();
    await this.mail.send(account.email, 'Your ServiceHub account was deleted', 'Your account and profile were deleted.');
    return { message: 'Your account was deleted.' };
  }
}

/** Trusts the first bytes of the file, not the type the browser declares. */
function checkAvatar(dataUrl: string) {
  const data = /^data:image\/(?:png|jpeg);base64,([A-Za-z0-9+/]+=*)$/.exec(dataUrl)?.[1];
  const bytes = Buffer.from(data ?? '', 'base64');
  const isImage = bytes.subarray(0, 4).toString('hex') === '89504e47' || bytes.subarray(0, 3).toString('hex') === 'ffd8ff';
  if (!isImage) throw new BadRequestException('The picture must be a PNG or JPEG image');
  if (bytes.length > MAX_AVATAR_BYTES) throw new BadRequestException('The picture must be smaller than 1 MB');
}

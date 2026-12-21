import { Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';

/** Sends account emails through SMTP_URL. Without SMTP_URL nothing is sent and a warning is logged. */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport = process.env.SMTP_URL ? createTransport(process.env.SMTP_URL) : null;

  /** Never throws: a mail problem must not undo a signup or reveal which accounts exist. */
  async send(to: string, subject: string, text: string) {
    if (!this.transport) return this.logger.warn(`SMTP_URL is not set, "${subject}" was not sent`);
    try {
      await this.transport.sendMail({ from: process.env.MAIL_FROM || 'no-reply@servicehub.dev', to, subject, text });
    } catch (error) {
      this.logger.error(`"${subject}" was not sent: ${(error as Error).message}`);
    }
  }
}

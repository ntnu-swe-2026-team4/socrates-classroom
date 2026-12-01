export interface EmailAddress {
  email: string;
  name: string;
}

export interface EmailMessageBuilder {
  to?: string | EmailAddress | (string | EmailAddress)[];
  cc?: string | EmailAddress | (string | EmailAddress)[];
  bcc?: string | EmailAddress | (string | EmailAddress)[];
  from: string | EmailAddress;
  subject: string;
  html?: string;
  text?: string;
}

export interface SendEmailBinding {
  send(message: EmailMessageBuilder): Promise<{ messageId: string }>;
}

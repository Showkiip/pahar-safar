export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  // A success message shown above the form.
  notice?: string;
  // Development only: the link an email would have carried, when no mail server is set up.
  devLink?: string;
  // Sign-in: the password was right and an authenticator code is needed next.
  needCode?: boolean;
  // Two-step setup: the new backup codes, shown once.
  codes?: string[];
};

export type FormAction = (prev: FormState, fd: FormData) => Promise<FormState>;

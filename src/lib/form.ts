export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  // A success message shown above the form.
  notice?: string;
  // Development only: the link an email would have carried, when no mail server is set up.
  devLink?: string;
};

export type FormAction = (prev: FormState, fd: FormData) => Promise<FormState>;

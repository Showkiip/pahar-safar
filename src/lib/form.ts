export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

export type FormAction = (prev: FormState, fd: FormData) => Promise<FormState>;

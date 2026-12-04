declare module "*.css";

interface Window {
  tgfDialogs: {
    confirm(message: string): Promise<boolean>;
    prompt(message: string, defaultValue?: string): Promise<string | null>;
  };
}

import { Notifier } from "../store/notifier.ts";

export type OptionSheetRequest = {
  title: string;
  message?: string;
  options: { label: string; onPress: () => void }[];
};

/** The list of choices Android is showing, if any: see `chooseOption`. */
class OptionSheetStore extends Notifier {
  request: OptionSheetRequest | null = null;

  show(request: OptionSheetRequest): void {
    this.request = request;
    this.notify();
  }

  close(): void {
    if (!this.request) return;
    this.request = null;
    this.notify();
  }
}

export const optionSheetStore = new OptionSheetStore();

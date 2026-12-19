import 'preact';

declare module 'preact' {
  namespace JSX {
    interface HTMLAttributes<_RefType extends EventTarget = EventTarget> {
      focusgroup?: string;
      focusgroupstart?: boolean;
    }
  }
}

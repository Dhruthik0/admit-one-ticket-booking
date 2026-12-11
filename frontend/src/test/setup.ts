import '@testing-library/jest-dom/vitest';

// jsdom has no <dialog> modal support yet; this minimal stand-in mirrors the browser's open/close behaviour.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

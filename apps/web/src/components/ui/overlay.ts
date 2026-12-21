// Shared by Dialog and Sheet: both dim the page the same way, in 200ms in and 150ms out.
export const OVERLAY_CLASS =
  'fixed inset-0 z-50 bg-black/40 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-200';

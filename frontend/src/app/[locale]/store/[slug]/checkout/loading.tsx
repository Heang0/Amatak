export default function CheckoutLoading() {
  return (
    <div aria-busy="true" className="mx-auto w-full max-w-none px-3 py-6 motion-safe:animate-pulse">
      <div className="mb-6 h-7 w-40 rounded bg-current opacity-10" />
      <div className="grid gap-5 md:grid-cols-2">
        <div className="h-56 rounded-xl border border-current opacity-10" />
        <div className="h-72 rounded-xl bg-current opacity-5" />
      </div>
    </div>
  );
}

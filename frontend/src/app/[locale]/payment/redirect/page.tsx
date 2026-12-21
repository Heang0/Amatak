export default async function PaymentRedirectPage(props: {params: Promise<{locale:string}>; searchParams: Promise<{source?:string}>}) {
  const [params,searchParams]=await Promise.all([props.params,props.searchParams]);
  const isKm = params.locale === 'km';

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 text-gray-900 dark:bg-[#090b0f] dark:text-white">
      <section
        role="status"
        aria-live="polite"
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#111318]"
      >
        <span
          aria-hidden="true"
          className="h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-gray-900 dark:border-white/20 dark:border-t-white"
        />
        <div>
          <h1 className="text-lg font-semibold">
            {isKm ? 'កំពុងបើកទំព័រទូទាត់...' : 'Preparing your payment...'}
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            {searchParams.source === 'store'
              ? (isKm ? 'អ្នកអាចបង់ប្រាក់តាម ABA ឬស្កេន KHQR។' : 'You can pay with ABA or scan KHQR.')
              : isKm ? 'សូមរង់ចាំ ខណៈពេលយើងបើកទំព័រទូទាត់។' : 'Please wait while we open the payment page.'}
          </p>
        </div>
      </section>
    </main>
  );
}

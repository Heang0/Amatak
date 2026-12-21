import { usePathname } from 'next/navigation';

export default function CheckoutUnavailable({ km }: { km: boolean }) {
  const path = usePathname();
  return (
    <section className="mx-auto max-w-lg px-5 py-16 text-center">
      <h1 className="text-lg font-semibold leading-relaxed">
        {km ? 'ហាងនេះមិនទទួលការបញ្ជាទិញតាមអ៊ីនធឺណិតទេ។' : 'This store is not accepting online orders.'}
      </h1>
      <a className="mt-5 inline-block underline underline-offset-4" href={path.replace(/\/checkout\/?$/, '') || '/'}>
        {km ? 'ត្រឡប់ទៅហាង' : 'Back to store'}
      </a>
    </section>
  );
}

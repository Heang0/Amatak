export default function ProductsLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse">
      <div className="h-8 w-48 bg-gray-200 dark:bg-white/10" />
      <div className="flex gap-3">
        <div className="h-10 w-32 bg-gray-200 dark:bg-white/10" />
        <div className="h-10 w-24 bg-gray-100 dark:bg-white/5" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }, (_, idx) => (
          <div key={idx} className="space-y-3">
            <div className="aspect-square w-full bg-gray-200 dark:bg-white/10" />
            <div className="h-4 w-3/4 bg-gray-200 dark:bg-white/10" />
            <div className="h-4 w-1/3 bg-gray-100 dark:bg-white/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

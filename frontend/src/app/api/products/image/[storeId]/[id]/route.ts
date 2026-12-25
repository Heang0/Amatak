const apiUrl = (
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

export async function GET(
  _: Request,
  { params }: {
    params: Promise<{ storeId: string; id: string }>
  }
) {
  const { storeId, id } = await params;

  if (![storeId, id].every(value => /^[a-f0-9]{24}$/i.test(value))) {
    return new Response(null, { status: 404 });
  }

  try {
    const response = await fetch(
      `${apiUrl}/api/products/image/${storeId}/${id}`,
      {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(20000),
      }
    );

    if (!response.ok) {
      return new Response(null, {
        status: response.status,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const type = response.headers.get("content-type") || "";

    if (!/^image\/(webp|jpeg|png)$/.test(type)) {
      return new Response(null, { status: 502 });
    }

    return new Response(await response.arrayBuffer(), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
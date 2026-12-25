const apiUrl = (
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

export async function GET(
  request: Request,
  { params }: {
    params: Promise<{ storeId: string; id: string }>
  }
) {
  const { storeId, id } = await params;
  const versions = new URL(request.url).searchParams.getAll("v");
  const version = versions[0];

  if (versions.length > 1 || (version !== undefined && !/^[a-f0-9]{32}$/.test(version))) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const photos = new URL(request.url).searchParams.getAll("photo");
  const photo = photos[0];

  if (
    photos.length > 1 ||
    (photo !== undefined &&
      (!/^[1-9][0-9]*$/.test(photo) ||
       !Number.isSafeInteger(Number(photo)) ||
       !version))
  ) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const query = new URLSearchParams();
  if (version) query.set("v", version);
  if (photo) query.set("photo", photo);

  const versionQuery = query.size ? `?${query.toString()}` : "";

  if (![storeId, id].every(value => /^[a-f0-9]{24}$/i.test(value))) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  try {
    let response = await fetch(
      `${apiUrl}/api/products/image/${storeId}/${id}${versionQuery}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      }
    );

    let recovered = false;

    if (!photo && version && response.status === 404) {
      response = await fetch(
        `${apiUrl}/api/products/image/${storeId}/${id}`,
        {
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        }
      );

      recovered = response.ok;
    }

    if (!response.ok) {
      return new Response(null, {
        status: response.status,
        headers: { "Cache-Control": "no-store" },
      });
    }

    if (photo && response.headers.get("X-Amatak-Gallery") !== `${photo}:${version}`) {
      return new Response(null, {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const type = response.headers.get("content-type") || "";

    if (!/^image\/(webp|jpeg|png)$/.test(type)) {
      return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
    }

    return new Response(await response.arrayBuffer(), {
      headers: {
        "Content-Type": type,
        "Cache-Control": recovered
          ? "no-store"
          : version
            ? "public, max-age=2592000, s-maxage=86400, immutable"
            : "public, max-age=300, s-maxage=60, stale-while-revalidate=300",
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
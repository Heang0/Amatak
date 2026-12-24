import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  if (!slug || !/^[a-zA-Z0-9_-]{1,128}$/.test(slug)) {
    return NextResponse.json(
      { message: "Invalid store slug" },
      { status: 400 },
    );
  }

  const backendUrl = (
    process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
  ).replace(/\/+$/, "");

  try {
    const response = await fetch(
      `${backendUrl}/api/stores/${encodeURIComponent(slug)}`,
      {
        method: "GET",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(20000),
      },
    );

    if (!response.ok) {
      console.error("[CheckoutStore API] Backend status:", response.status);

      return NextResponse.json(
        { message: "Store unavailable" },
        {
          status: response.status === 404 ? 404 : 502,
        },
      );
    }

    const data = await response.json();

    if (!data._id && !data.id) {
      return NextResponse.json(
        { message: "Invalid store response" },
        { status: 502 },
      );
    }

    return NextResponse.json(
      {
        _id: data._id || data.id,
        name: data.name,
        deliverySettings: data.deliverySettings,
        plan: {
          planId: {
            price: data.plan?.planId?.price,
          },
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("[CheckoutStore API]", error);

    return NextResponse.json(
      { message: "Unable to connect to store API" },
      { status: 502 },
    );
  }
}

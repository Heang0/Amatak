import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!/^[a-f0-9]{24}$/i.test(id)) {
      return NextResponse.json(
        { tracked: false },
        { status: 400 }
      );
    }

    const body = await request.text();

    if (body.length > 9500) {
      return NextResponse.json(
        { tracked: false },
        { status: 413 }
      );
    }

    const apiUrl = (
      process.env.INTERNAL_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://localhost:5000"
    ).replace(/\/+$/, "");

    const response = await fetch(
      `${apiUrl}/api/stores/${encodeURIComponent(id)}/telegram-visitors`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        { tracked: false },
        { status: response.status }
      );
    }

    const data = await response.json();

    return NextResponse.json({
      tracked: data.tracked === true,
    });
  } catch {
    return NextResponse.json(
      { tracked: false },
      { status: 502 }
    );
  }
}

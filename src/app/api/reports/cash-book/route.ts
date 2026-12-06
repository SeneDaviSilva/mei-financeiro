import { NextResponse } from "next/server";
import { DomainError } from "../../../../domain/shared/errors/domain.error";
import { requireAuth } from "../../../../infrastructure/auth/require-auth";
import { makeUseCases } from "../../../../infrastructure/factories/make-use-cases";

function parseStrictPositiveInt(raw: string | null): number | null {
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

export async function GET(request: Request) {
  await requireAuth();

  const { searchParams } = new URL(request.url);
  const month = parseStrictPositiveInt(searchParams.get("month"));
  const year = parseStrictPositiveInt(searchParams.get("year"));

  if (month === null || year === null) {
    return NextResponse.json(
      { error: "Informe um mês e um ano válidos para exportar o livro-caixa." },
      { status: 400 },
    );
  }

  try {
    const useCases = await makeUseCases();
    const exported = await useCases.exportCashBook.execute({ month, year });

    return new Response(new Uint8Array(exported.content), {
      status: 200,
      headers: {
        "Content-Type": exported.mimeType,
        "Content-Disposition": `attachment; filename="${exported.fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof DomainError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }

    return NextResponse.json(
      { error: "Não foi possível gerar o arquivo do livro-caixa." },
      { status: 500 },
    );
  }
}


const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatMoney(amountCents: number): string {
  return brlFormatter.format(amountCents / 100);
}

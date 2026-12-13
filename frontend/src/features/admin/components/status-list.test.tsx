import { useQuery } from "@tanstack/react-query";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import { requestWorkflow, type RequestStatus } from "@/lib/contracts";
import { renderWithProviders } from "@/test/render";
import { setSite } from "@/test/site";
import { StatusList } from "./status-list";

interface Order {
  id: string;
  customer: string;
  status: RequestStatus;
}

const statusLabels: Record<RequestStatus, string> = {
  new: "Yeni",
  in_progress: "Hazırlanıyor",
  done: "Teslim edildi",
  cancelled: "İptal",
};

const orders: Order[] = [
  { id: "order-1", customer: "Ayşe Kaya — 2 simit", status: "new" },
  { id: "order-2", customer: "Mehmet Öz — 1 pasta", status: "in_progress" },
  { id: "order-3", customer: "Elif Demir — 6 poğaça", status: "done" },
];

function OrderList({
  load,
  onChange = vi.fn(),
}: {
  load: () => Promise<Order[]>;
  onChange?: (order: Order, next: RequestStatus) => void;
}) {
  const query = useQuery({ queryKey: ["orders"], queryFn: load });
  return (
    <StatusList
      label="Siparişler"
      query={query}
      workflow={requestWorkflow}
      statusLabels={statusLabels}
      empty={{ title: "Henüz sipariş yok", body: "Gelen siparişler burada görünür." }}
      getId={(order) => order.id}
      getStatus={(order) => order.status}
      renderItem={(order) => <p>{order.customer}</p>}
      onStatusChange={onChange}
    />
  );
}

function orderRow(customer: string): HTMLElement {
  const row = screen.getByText(customer).closest("li");
  if (!row) throw new Error(`No row for ${customer}`);
  return row;
}

describe("StatusList", () => {
  beforeEach(() => setSite({ locale: "tr" }));

  test("shows a loading state first", () => {
    renderWithProviders(<OrderList load={() => new Promise<Order[]>(() => undefined)} />);
    expect(screen.getByRole("status", { name: "Siparişler" })).toBeInTheDocument();
  });

  test("explains an empty list", async () => {
    renderWithProviders(<OrderList load={() => Promise.resolve([])} />);
    expect(await screen.findByText("Henüz sipariş yok")).toBeInTheDocument();
  });

  test("offers only the moves the workflow allows", async () => {
    const onChange = vi.fn();
    renderWithProviders(<OrderList load={() => Promise.resolve(orders)} onChange={onChange} />);
    expect(await screen.findByRole("list", { name: "Siparişler" })).toBeInTheDocument();
    const fresh = orderRow("Ayşe Kaya — 2 simit");
    const delivered = orderRow("Elif Demir — 6 poğaça");
    expect(within(fresh).getByRole("button", { name: "Hazırlanıyor yap" })).toBeEnabled();
    expect(within(fresh).getByRole("button", { name: "İptal yap" })).toBeEnabled();
    expect(
      within(orderRow("Mehmet Öz — 1 pasta")).getByRole("button", { name: "Teslim edildi yap" }),
    ).toBeEnabled();
    expect(within(delivered).queryByRole("button")).not.toBeInTheDocument();
    expect(within(delivered).getByText("Teslim edildi")).toBeInTheDocument();

    await userEvent.click(within(fresh).getByRole("button", { name: "Hazırlanıyor yap" }));
    expect(onChange).toHaveBeenCalledWith(orders[0], "in_progress");
  });

  test("filters by status and shows counts", async () => {
    renderWithProviders(<OrderList load={() => Promise.resolve(orders)} />);
    const filters = await screen.findByRole("group", { name: "Duruma göre süz" });
    const all = within(filters).getByRole("button", { name: /^Tümü/ });
    expect(all).toHaveAttribute("aria-pressed", "true");
    expect(all).toHaveTextContent("3");
    const delivered = within(filters).getByRole("button", { name: /^Teslim edildi/ });
    expect(delivered).toHaveTextContent("1");
    await userEvent.click(delivered);
    expect(delivered).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Elif Demir — 6 poğaça")).toBeInTheDocument();
    expect(screen.queryByText("Ayşe Kaya — 2 simit")).not.toBeInTheDocument();
    await userEvent.click(within(filters).getByRole("button", { name: /^İptal/ }));
    expect(screen.getByText("Bu durumda kayıt yok.")).toBeInTheDocument();
  });

  test("explains a failure and recovers on retry", async () => {
    let attempts = 0;
    const load = () => {
      attempts += 1;
      return attempts === 1
        ? Promise.reject(new ApiError(503, "unavailable"))
        : Promise.resolve(orders);
    };
    renderWithProviders(<OrderList load={load} />);
    expect(
      await screen.findByText("Site şu an yanıt veremiyor. Birazdan tekrar deneyin."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tekrar dene" }));
    expect(await screen.findByText("Ayşe Kaya — 2 simit")).toBeInTheDocument();
  });
});

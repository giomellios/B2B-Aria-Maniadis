import { cacheTag } from "next/cache";
import { CartItems } from "@/features/cart/components/cart-items";
import { OrderSummary } from "@/features/cart/components/order-summary";
import { ReorderNotice } from "@/features/cart/components/reorder-notice";
import { PromotionCode } from "@/features/cart/components/promotion-code";
import { getActiveOrder } from "@/features/cart/services/cart.service";

export async function Cart() {
  "use cache: private";
  cacheTag("cart");
  cacheTag("active-order");

  const activeOrder = await getActiveOrder();

  // Handle empty cart case
  if (!activeOrder || activeOrder.lines.length === 0) {
    return <CartItems activeOrder={null} />;
  }

  return (
    <>
      <ReorderNotice cartCode={activeOrder.code} />
      <div className="grid gap-8 lg:grid-cols-3 lg:gap-10">
        <CartItems activeOrder={activeOrder} />

        <div className="lg:col-span-1">
          <OrderSummary activeOrder={activeOrder} />
          <PromotionCode activeOrder={activeOrder} />
        </div>
      </div>
    </>
  );
}

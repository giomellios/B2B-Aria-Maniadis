"use client";

import { useState } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/design-system";
import ContactStep from "@/features/checkout/components/steps/contact-step";
import ShippingAddressStep from "@/features/checkout/components/steps/shipping-address-step";
import DeliveryStep from "@/features/checkout/components/steps/delivery-step";
import PaymentStep from "@/features/checkout/components/steps/payment-step";
import ReviewStep from "@/features/checkout/components/steps/review-step";
import OrderSummary from "@/features/checkout/components/order-summary";
import { useCheckout } from "@/features/checkout/hooks/use-checkout";
import { useT } from "@/lib/i18n/provider";
import { isOrderAddressComplete } from "@/lib/utils";

type CheckoutStep = "contact" | "shipping" | "delivery" | "payment" | "review";

export default function CheckoutFlow() {
  const { order, isGuest } = useCheckout();
  const t = useT().checkout.steps;

  const getStepOrder = (): CheckoutStep[] => {
    if (isGuest) {
      return ["contact", "shipping", "delivery", "payment", "review"];
    }
    return ["shipping", "delivery", "payment", "review"];
  };

  const stepOrder = getStepOrder();

  const getInitialState = () => {
    const completed = new Set<CheckoutStep>();
    let current: CheckoutStep = stepOrder[0];

    if (isGuest) {
      if (order.customer?.emailAddress) {
        completed.add("contact");
        current = "shipping";
      }
    }

    // An incomplete address (saved before all fields were required) has to be completed first.
    if (
      isOrderAddressComplete(order.shippingAddress) &&
      isOrderAddressComplete(order.billingAddress)
    ) {
      if (!isGuest || completed.has("contact")) {
        completed.add("shipping");
        current = "delivery";
      }
    }

    if (order.shippingLines && order.shippingLines.length > 0) {
      if (completed.has("shipping")) {
        completed.add("delivery");
        current = "payment";
      }
    }

    return { completed, current };
  };

  const initialState = getInitialState();
  const [currentStep, setCurrentStep] = useState<CheckoutStep>(initialState.current);
  const [completedSteps, setCompletedSteps] = useState<Set<CheckoutStep>>(initialState.completed);

  const handleStepComplete = (step: CheckoutStep) => {
    setCompletedSteps((prev) => new Set([...prev, step]));

    const currentIndex = stepOrder.indexOf(step);
    if (currentIndex < stepOrder.length - 1) {
      setCurrentStep(stepOrder[currentIndex + 1]);
    }
  };

  const canAccessStep = (step: CheckoutStep): boolean => {
    const stepIndex = stepOrder.indexOf(step);

    if (stepIndex === 0) return true;

    const previousStep = stepOrder[stepIndex - 1];
    return completedSteps.has(previousStep);
  };

  const getStepNumber = (step: CheckoutStep): number => {
    return stepOrder.indexOf(step) + 1;
  };

  return (
    <div className="grid lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2">
        <Accordion
          type="single"
          collapsible
          value={currentStep}
          onValueChange={(value) => {
            if (value && canAccessStep(value as CheckoutStep)) {
              setCurrentStep(value as CheckoutStep);
            }
          }}
          className="space-y-4"
        >
          {isGuest && (
            <AccordionItem
              value="contact"
              className="rounded-md border bg-card px-6 transition-colors duration-300 data-[state=open]:border-primary/40"
            >
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold tabular-nums transition-colors duration-300 ${
                      completedSteps.has("contact")
                        ? "bg-primary text-primary-foreground"
                        : currentStep === "contact"
                          ? "border border-primary text-primary"
                          : "border border-border text-muted-foreground"
                    }`}
                  >
                    {completedSteps.has("contact") ? "✓" : getStepNumber("contact")}
                  </div>
                  <span className="text-xl">{t.contact}</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4">
                <ContactStep onComplete={() => handleStepComplete("contact")} />
              </AccordionContent>
            </AccordionItem>
          )}

          <AccordionItem
            value="shipping"
            className="rounded-md border bg-card px-6 transition-colors duration-300 data-[state=open]:border-primary/40"
            disabled={!canAccessStep("shipping")}
          >
            <AccordionTrigger className="hover:no-underline" disabled={!canAccessStep("shipping")}>
              <div className="flex items-center gap-3">
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold tabular-nums transition-colors duration-300 ${
                    completedSteps.has("shipping")
                      ? "bg-primary text-primary-foreground"
                      : currentStep === "shipping"
                        ? "border border-primary text-primary"
                        : "border border-border text-muted-foreground"
                  }`}
                >
                  {completedSteps.has("shipping") ? "✓" : getStepNumber("shipping")}
                </div>
                <span className="text-xl">{t.shipping}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              <ShippingAddressStep onComplete={() => handleStepComplete("shipping")} />
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="delivery"
            className="rounded-md border bg-card px-6 transition-colors duration-300 data-[state=open]:border-primary/40"
            disabled={!canAccessStep("delivery")}
          >
            <AccordionTrigger className="hover:no-underline" disabled={!canAccessStep("delivery")}>
              <div className="flex items-center gap-3">
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold tabular-nums transition-colors duration-300 ${
                    completedSteps.has("delivery")
                      ? "bg-primary text-primary-foreground"
                      : currentStep === "delivery"
                        ? "border border-primary text-primary"
                        : "border border-border text-muted-foreground"
                  }`}
                >
                  {completedSteps.has("delivery") ? "✓" : getStepNumber("delivery")}
                </div>
                <span className="text-xl">{t.delivery}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              <DeliveryStep onComplete={() => handleStepComplete("delivery")} />
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="payment"
            className="rounded-md border bg-card px-6 transition-colors duration-300 data-[state=open]:border-primary/40"
            disabled={!canAccessStep("payment")}
          >
            <AccordionTrigger className="hover:no-underline" disabled={!canAccessStep("payment")}>
              <div className="flex items-center gap-3">
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold tabular-nums transition-colors duration-300 ${
                    completedSteps.has("payment")
                      ? "bg-primary text-primary-foreground"
                      : currentStep === "payment"
                        ? "border border-primary text-primary"
                        : "border border-border text-muted-foreground"
                  }`}
                >
                  {completedSteps.has("payment") ? "✓" : getStepNumber("payment")}
                </div>
                <span className="text-xl">{t.payment}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              <PaymentStep onComplete={() => handleStepComplete("payment")} />
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            value="review"
            className="rounded-md border bg-card px-6 transition-colors duration-300 data-[state=open]:border-primary/40"
            disabled={!canAccessStep("review")}
          >
            <AccordionTrigger className="hover:no-underline" disabled={!canAccessStep("review")}>
              <div className="flex items-center gap-3">
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold tabular-nums transition-colors duration-300 ${
                    currentStep === "review"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {getStepNumber("review")}
                </div>
                <span className="text-xl">{t.review}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              <ReviewStep onEditStep={setCurrentStep} />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>

      <div className="lg:col-span-1">
        <OrderSummary />
      </div>
    </div>
  );
}

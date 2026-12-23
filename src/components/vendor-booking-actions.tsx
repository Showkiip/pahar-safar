import type { BookingStatus, CancelStanding } from "@prisma/client";
import { acceptBooking, declineBooking, markBookingDone, vendorCancelBooking } from "@/actions/booking";
import { autoCompleteAt } from "@/lib/booking-done";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/strings";
import { ActionDialog } from "./admin-actions";

// The answers a vendor can give, shared by the table and the booking page.
export function BookingActions({
  id,
  status,
  ended,
  doneAt,
  variant,
  standing,
}: {
  id: string;
  status: BookingStatus;
  ended: boolean;
  // When this vendor marked the trip done; the guest then confirms it.
  doneAt: Date | null;
  variant: "icon" | "button";
  // Tells the vendor what this cancellation will do to their record.
  standing: CancelStanding;
}) {
  const v = t.vendor;
  if (status === "REQUESTED") {
    return (
      <>
        <ActionDialog
          action={acceptBooking.bind(null, id)}
          variant={variant}
          tone="primary"
          icon="check"
          label={v.accept}
          title={v.acceptTitle}
          body={v.acceptBody}
          confirmLabel={v.accept}
          success={v.accepted}
        />
        <ActionDialog
          action={declineBooking.bind(null, id)}
          variant={variant}
          tone="danger"
          icon="x"
          label={v.decline}
          title={v.declineTitle}
          body={v.declineBody}
          confirmLabel={v.decline}
          success={v.declined}
        />
      </>
    );
  }
  if (status === "DISPUTED") {
    return variant === "button" ? <p className="max-w-md self-center text-sm text-muted">{v.inDispute}</p> : null;
  }
  if (status === "CONFIRMED") {
    return (
      <>
        {doneAt && variant === "button" && (
          <p className="self-center text-sm text-muted">{v.waitingForGuest(formatDate(autoCompleteAt(doneAt)))}</p>
        )}
        {ended && !doneAt && (
          <ActionDialog
            action={markBookingDone.bind(null, id)}
            variant={variant}
            tone="primary"
            icon="check"
            label={v.markCompleted}
            title={v.completeTitle}
            body={v.completeBody}
            confirmLabel={v.markCompleted}
            success={v.completed}
          />
        )}
        <ActionDialog
          action={vendorCancelBooking.bind(null, id)}
          variant={variant}
          tone="danger"
          icon="ban"
          label={v.cancelConfirmed}
          title={v.cancelTitle}
          body={`${v.cancelBody} ${t.standing.cancelWarning[standing]}`}
          confirmLabel={v.cancelConfirmed}
          success={v.cancelled}
        />
      </>
    );
  }
  return null;
}

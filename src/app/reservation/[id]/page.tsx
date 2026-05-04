import { ReservationClient } from "@/components/ReservationClient";

export default function ReservationPage({ params }: { params: { id: string } }) {
  return <ReservationClient reservationId={params.id} />;
}

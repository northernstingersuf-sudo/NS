export default function DeliveryNotice() {
  // Midnight in Sweden on the first shipping day.
  if (Date.now() >= Date.parse("2027-01-11T00:00:00+01:00")) return null;

  return (
    <aside aria-label="Leveransinformation" className="bg-ink px-5 py-4 text-center text-sm leading-6 text-paper sm:px-8 sm:text-base">
      <strong className="block font-semibold">Leveransuppehåll över jul</strong>
      Du kan beställa som vanligt. Vi börjar skicka beställningar igen den{" "}
      <time dateTime="2027-01-11" className="whitespace-nowrap font-semibold">11 januari 2027</time>.
    </aside>
  );
}

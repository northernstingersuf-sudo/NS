import type { Metadata } from "next";
import Page from "@/components/Page";
import { businessDetails } from "@/lib/business";

export const metadata: Metadata = { title: "Cookies och lokal lagring" };

export default function CookiesPage() {
  return (
    <Page title="Cookies och lokal lagring">
      <p>Den här sidan beskriver cookies och liknande teknik som används av Northern Stingers webbplats.</p>
      <h2>Nödvändig lagring och dess varaktighet</h2>
      <ul className="list-disc space-y-3 pl-5">
        <li><strong>Konto och favoriter.</strong> När du loggar in använder Supabase sessionskakor för att hålla dig inloggad. De sparas i upp till 400 dagar från att de sätts eller förnyas och tas bort när du loggar ut. Dina favoriter sparas på ditt konto.</li>
        <li><strong>Varukorg.</strong> Webbläsarens lokala lagring (<code>ns-cart</code>) kommer ihåg din varukorg mellan besök. Den töms efter en slutförd beställning eller när du tar bort varorna. Du kan också rensa lagringen i webbläsaren.</li>
        <li><strong>Kassa.</strong> Sessionslagringen (<code>ns-checkout-key</code>) förhindrar dubbla beställningar vid ett nytt försök. Den rensas efter en slutförd beställning eller när webbläsarfliken stängs.</li>
      </ul>
      <h2>Analys och marknadsföring</h2>
      <p>Butiken använder nödvändig lagring för de funktioner som beskrivs ovan. Vi använder inga analys- eller marknadsföringskakor eller spårningspixlar. Nödvändig lagring kräver inget cookieval. Du kan rensa lagringen eller blockera kakor i webbläsaren.</p>
      <h2>Kontakt</h2>
      <p>Frågor om lagring och personuppgifter? Läs <a href="/integritetspolicy">integritetspolicyn</a> eller kontakta <a href={`mailto:${businessDetails.email}`}>{businessDetails.email}</a>.</p>
      <p className="text-xs">Senast uppdaterad: 29 november 2026.</p>
    </Page>
  );
}

import type { Metadata } from 'next';
import { Rows, Worked } from '@/components/audience/parts';
import { Contact } from '@/components/contact-section';
import { Nav } from '@/components/nav';
import { Button, Faq, Section, Shot, TextLink } from '@/components/ui';
import { ASK, BRAND } from '@/lib/brand';
import { SHOTS } from '@/lib/shots';

export const metadata: Metadata = {
  title: 'For CRM teams',
  description: 'A ranked contact list with a reason and a product beside each customer, and one in ten held back so you can measure the campaign.',
};

const GET = [
  { t: 'Monday: who, and why', d: 'Each customer gets one reason to hear from you: a second visit to win, a product about to run out, a seasonal shopper not yet back, or a long silence. The list is ordered by likely sales over the next 30 days, so you can stop wherever your budget does.' },
  { t: 'Before the brief: what to say', d: 'The reason and a suggested product sit beside each customer. Filter by segment, brand, category, store or e-shop, and give each group its own message in place of one email to the base.' },
  { t: 'After the send: what it changed', d: 'One customer in ten is held back and listed in a separate file marked “do not send”. When later tills are loaded, both groups are compared on what they bought, whatever the CRM credits to itself.' },
];
const BACK = [
  { t: 'The size first', d: 'How many customers match, and how many of them your CRM can reach.' },
  { t: 'One Excel', d: 'A sheet for the CRM with the customer id, the reason and the suggested product. A second sheet for the stores.' },
  { t: 'What to check', d: 'A reminder that marketing consent is not in the data and must be applied in your CRM before you send.' },
];
const STEPS = [
  { t: 'Load two files', d: 'The till extract and the customer export. New weeks are added the same way.' },
  { t: 'Choose the list', d: 'Pick a reason and a group. See its size and likely sales before you commit.' },
  { t: 'Send from your CRM', d: 'Load the file, apply opt-outs, leave out the held-back group, and send.' },
];
const QA = [
  { q: 'Does it replace our CRM?', a: 'No. Your CRM keeps the templates, the sends and the consent. This decides who goes in the segment and gives you the file.' },
  { q: 'We do not use Insider. Can we still use it?', a: 'Yes. The customer file is mapped by column, so an export from another CRM works if it holds a customer id and the loyalty card number. Insider’s export format needs no mapping.' },
  { q: 'Is “likely sales” a promise?', a: 'No. It says what similar customers usually spend in the next 30 days, contacted or not. The held-back group is what shows the effect of your message.' },
  { q: 'What about customers who have just bought?', a: 'Anyone who bought in the last few weeks is left out, except a new customer due a second visit. Load the latest tills before you build a list, because an old list includes people who have bought since.' },
];

export default function Page() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={96}>
          <div className="grid items-center gap-12 lg:grid-cols-[6fr_7fr]">
            <div className="min-w-0">
              <h1 className="t-h1">Send to the people about to buy.</h1>
              <p className="t-lead mt-5 max-w-[42ch] text-muted">{BRAND} turns your tills and loyalty file into a ranked contact list, with a reason and a product beside each customer.</p>
              <div className="mt-8 flex flex-wrap gap-3"><Button href="#contact">Book a demo</Button><Button href="/demo" kind="plain">Try the demo</Button></div>
            </div>
            <Shot src={SHOTS.contactLists} priority alt="Contact lists: reasons, segments and filters, with the number of customers to contact and the group held back" sizes="(min-width: 1024px) 640px, 100vw" />
          </div>
        </Section>

        <Section pad={64} tone="fill" className="text-center">
          <h2 className="t-h3 mx-auto max-w-[26ch]">You know the base is tired of one email for everyone.</h2>
          <p className="t-lead mx-auto mt-4 max-w-[54ch] text-muted">The detail you need to do better is in the tills: what each person bought, when it runs out, and how long they have been away.</p>
        </Section>

        <Section pad={112}>
          <h2 className="t-h2 max-w-[16ch]">A campaign week, with the list done</h2>
          <div className="mt-12"><Rows items={GET} /></div>
        </Section>

        <Section pad={80} tone="ink">
          <h2 className="t-h2 max-w-[18ch] text-white">Or write it to {ASK}</h2>
          <Worked dark ask="Customers whose skincare is about to run out. Best tenth only, leave out anyone who has bought since. Excel for the CRM and one for the stores." back={BACK} />
        </Section>

        <Section pad={96} tone="fill">
          <h2 className="t-h3">From file to send</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map((s, i) => <li key={s.t} className="min-w-0 border-t border-ink pt-5"><p className="t-small tabular-nums text-muted">Step {i + 1}</p><h3 className="t-sub mt-2">{s.t}</h3><p className="t-body mt-2 text-muted">{s.d}</p></li>)}
          </ol>
        </Section>

        <Section pad={64}>
          <div className="grid gap-10 lg:grid-cols-[4fr_7fr]">
            <div className="min-w-0"><h2 className="t-h3 max-w-[12ch]">What CRM teams ask first</h2><div className="mt-3"><TextLink href="/security">How customer data is handled</TextLink></div></div>
            <div className="min-w-0"><Faq items={QA} /></div>
          </div>
        </Section>
        <Contact pad={80} title="Bring one till extract and your customer file." />
      </main>
    </>
  );
}

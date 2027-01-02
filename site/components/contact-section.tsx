import { ContactForm } from './contact';
import { Section } from './ui';

/** Last section of every page. `pad` must differ from the section above it. */
export function Contact({ pad = 64, title = 'See it on your own tills.' }: { pad?: 48 | 64 | 80 | 96 | 112; title?: string }) {
  return (
    <Section pad={pad} tone="fill" id="contact" className="border-t border-line text-center">
      <p className="t-eyebrow">Contact</p>
      <h2 className="t-h2 mt-4">{title}</h2>
      <ContactForm />
    </Section>
  );
}

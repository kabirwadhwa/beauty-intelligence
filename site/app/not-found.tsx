import { Nav } from '@/components/nav';
import { Button, Section } from '@/components/ui';

export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={112}>
          <h1 className="t-h1">This page does not exist.</h1>
          <p className="t-lead mt-5 text-muted">Check the address, or start from one of these.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Button href="/">Go to the home page</Button><Button href="/product" kind="plain">See the product</Button></div>
        </Section>
      </main>
    </>
  );
}

import Link from 'next/link';
import type { ReactNode } from 'react';
import { asc, eq } from 'drizzle-orm';

import { db } from '@/db';
import { platformSettings, plans } from '@/db/schema';
import { PhoneMockup, QrCard } from '@/components/phone-mockup';
import { trialDaysFor } from '@/lib/billing';
import { formatPrice } from '@/lib/format';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: { absolute: 'CartaBar — Carta digital para bares y restaurantes' },
  description:
    'Tu carta en el móvil de tus clientes: QR, alérgenos, traducción automática a 5 idiomas e importación desde PDF o foto. Prueba gratis, sin cobro durante la prueba.',
};

type Plan = typeof plans.$inferSelect;

const btn =
  'inline-flex items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand/40';
const btnPrimary = `${btn} bg-brand text-white shadow-md shadow-brand/25 hover:bg-brand-deep`;
const btnSecondary = `${btn} border border-brand-deep/25 text-brand-deep hover:bg-sand-deep`;
const container = 'mx-auto max-w-6xl px-4 sm:px-6';

function Icon({ d, light = false }: { d: string; light?: boolean }) {
  return (
    <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${light ? 'bg-white/15 text-white' : 'bg-brand/10 text-brand'}`}>
      <svg aria-hidden className="size-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} viewBox="0 0 24 24">
        <path d={d} />
      </svg>
    </span>
  );
}

const I = {
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
  shield: 'M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6l-8-3Zm-3 9 2 2 4-4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.500 5.500 12 3Z',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm3 15h2',
  qr: 'M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 0h2v2h-2v-2Zm4 0h2v2h-2v-2Zm-4 4h2v2h-2v-2Zm4 0h2v2h-2v-2Z',
  upload: 'M12 16V4m0 0L7 9m5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  chart: 'M4 20V10m6 10V4m6 16v-7m5 7H3',
  print: 'M7 9V3h10v6M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M7 14h10v7H7v-7Z',
  check: 'm5 12 4.500 4.500L19 7',
};

const advantages = [
  { icon: I.bolt, title: 'Cambios al instante', text: 'Sube un precio o marca un plato como agotado y tus clientes lo ven al momento. Sin reimprimir cartas ni pagar a una imprenta.' },
  { icon: I.shield, title: 'Alérgenos siempre claros', text: 'Cada plato indica sus alérgenos. Tus clientes lo consultan antes de pedir y tu equipo responde con seguridad.' },
  { icon: I.globe, title: 'Tus clientes, en su idioma', text: 'La carta se traduce sola a 5 idiomas. Un turista la lee en el suyo sin que tú escribas una línea.' },
  { icon: I.phone, title: 'Sin apps ni descargas', text: 'El cliente escanea el QR de la mesa y la carta se abre en el navegador de su móvil. Así de simple.' },
];

const steps = [
  { n: '1', title: 'Empieza tu prueba', text: 'Elige un plan y crea tu cuenta. Introduces la tarjeta en una página de pago segura de Stripe: hoy no se cobra nada.' },
  { n: '2', title: 'Monta tu carta', text: 'Importa la que ya tienes desde un PDF o una foto, o créala plato a plato. Las traducciones se generan solas.' },
  { n: '3', title: 'Imprime tu QR', text: 'Descarga el PDF listo para imprimir, ponlo en las mesas y tu carta digital ya está funcionando.' },
];

const faqs: { q: string; a: ReactNode }[] = [
  { q: '¿Cómo funciona la prueba gratuita?', a: 'Empiezas con todos los días de prueba que indica el plan, con acceso completo. Al crear la cuenta introduces tu tarjeta en una página de pago segura de Stripe, pero durante la prueba no se te cobra nada.' },
  { q: '¿Cuándo se me cobra?', a: 'Solo cuando termina la prueba: ese día se cobra automáticamente el precio del plan que elegiste, mensual o anual. Durante la prueba el importe cobrado es 0 €.' },
  { q: '¿Puedo cancelar? ¿Cómo?', a: 'Sí, cuando quieras desde tu panel, en «Mi suscripción». Si cancelas antes de que acabe la prueba no se te cobra nada y conservas el acceso hasta la fecha de fin de la prueba.' },
  { q: '¿Qué pasa si falla un pago?', a: '__GRACE__' },
  { q: '¿Se borran mis datos si cancelo?', a: 'No. Tus datos no se eliminan al cancelar: tu carta, tus platos y tus traducciones siguen guardados por si decides volver.' },
  { q: '¿Puedo cambiar de plan o pasar de mensual a anual?', a: 'Sí. Puedes cambiar de plan o de periodo de facturación desde «Mi suscripción» en tu panel.' },
  { q: '¿Necesito tarjeta para la prueba?', a: 'Sí. Se introduce en la página de pago segura de Stripe al registrarte. CartaBar nunca guarda ni ve los datos de tu tarjeta.' },
  { q: '¿Recibiré facturas?', a: 'Sí. Cada cobro genera su factura, que encontrarás en «Mi suscripción» dentro de tu panel.' },
];

function lines(text: string) {
  return text.split('\n').map((s) => s.trim()).filter(Boolean);
}

export default async function Home() {
  const rows: Plan[] = await db.select().from(plans).where(eq(plans.active, true)).orderBy(asc(plans.sortOrder)).limit(10);
  const [graceRow] = await db.select().from(platformSettings).where(eq(platformSettings.key, 'default_grace_days')).limit(1);
  const grace = Number(graceRow?.value) || 15;
  const trials = await Promise.all(rows.map((p) => trialDaysFor(p)));
  const trialDays = trials.find((d) => d > 0) ?? 7;
  const list = rows.map((plan, i) => ({ plan, trial: trials[i], year: plan.priceYearCents > 0 ? plan.priceYearCents : 0 }));

  return (
    <main>
      {/* HERO */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute -right-32 -top-32 -z-10 size-[28rem] rounded-full bg-mustard/25 blur-3xl" />
        <div className={`${container} grid items-center gap-12 py-12 sm:py-20 lg:grid-cols-[1.1fr_0.9fr]`}>
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1.5 text-sm font-semibold text-brand-deep">
              <span className="size-2 rounded-full bg-brand" />
              {trialDays} días gratis · sin cobro durante la prueba
            </p>
            <h1 className="mt-5 font-display text-5xl leading-[1.05] tracking-tight text-brand-deep sm:text-6xl">
              Tu carta, en el móvil de cada cliente.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-ink/80">
              CartaBar es la carta digital para bares y restaurantes: un QR en la mesa, alérgenos claros, traducción automática a 5 idiomas y cambios al instante. Sin apps y sin imprentas.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link className={btnPrimary} href="/empezar">
                Empezar prueba gratuita
              </Link>
              <Link className={btnSecondary} href="/c/la-esquina">
                Ver una carta de ejemplo
              </Link>
            </div>
            <p className="mt-5 text-sm text-ink/65">
              ¿Ya eres cliente?{' '}
              <Link className="font-semibold text-brand underline underline-offset-4" href="/login">
                Entrar
              </Link>
            </p>
          </div>
          <div className="relative mx-auto flex w-full max-w-sm justify-center pb-6 sm:max-w-md">
            <PhoneMockup className="rotate-2" />
            <QrCard className="absolute -bottom-2 -left-2 -rotate-6 sm:-left-8" />
          </div>
        </div>
      </section>

      {/* VENTAJAS */}
      <section className="bg-sand-deep/70 py-16 sm:py-24">
        <div className={`${container} grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className="font-display text-3xl tracking-tight text-brand-deep sm:text-4xl">Por qué una carta digital</h2>
            <p className="mt-4 max-w-prose text-base leading-7 text-ink/75">
              La carta de papel se mancha, se queda vieja y no habla otros idiomas. La digital se arregla en un minuto y está siempre en el bolsillo de quien la necesita.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {advantages.map((a) => (
              <li className="rounded-2xl bg-white/70 p-6 ring-1 ring-sand-line" key={a.title}>
                <Icon d={a.icon} />
                <h3 className="mt-4 font-display text-xl text-brand-deep">{a.title}</h3>
                <p className="mt-2 text-base leading-7 text-ink/75">{a.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CÓMO FUNCIONA */}
      <section className="scroll-mt-16 bg-brand-deep py-16 text-sand sm:py-24" id="como-funciona">
        <div className={container}>
          <h2 className="max-w-xl font-display text-3xl tracking-tight sm:text-4xl">Cómo funciona: de cero a tu carta en minutos</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            {steps.map((s) => (
              <li className="relative border-t border-sand/25 pt-6" key={s.n}>
                <span className="font-display text-6xl leading-none text-mustard">{s.n}</span>
                <h3 className="mt-4 font-display text-2xl">{s.title}</h3>
                <p className="mt-3 text-base leading-7 text-sand/80">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12">
            <Link className={`${btn} bg-mustard text-ink hover:bg-sand`} href="/empezar">
              Empezar prueba gratuita
            </Link>
          </div>
        </div>
      </section>

      {/* CARACTERÍSTICAS */}
      <section className="py-16 sm:py-24">
        <div className={container}>
          <h2 className="max-w-2xl font-display text-3xl tracking-tight text-brand-deep sm:text-4xl">Todo lo que necesita tu carta, incluido</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-6">
            <article className="rounded-3xl bg-brand p-7 text-white md:col-span-3">
              <Icon d={I.qr} light />
              <h3 className="mt-5 font-display text-2xl">Código QR para tus mesas</h3>
              <p className="mt-2 text-base leading-7 text-white/85">Un QR propio que abre tu carta al instante. Lo pones en mesas, barra o escaparate; si cambias la carta, el QR sigue siendo el mismo.</p>
            </article>
            <article className="rounded-3xl bg-white/70 p-7 ring-1 ring-sand-line md:col-span-3">
              <Icon d={I.phone} />
              <h3 className="mt-5 font-display text-2xl text-brand-deep">Carta pensada para el móvil</h3>
              <p className="mt-2 text-base leading-7 text-ink/75">Categorías, fotos y precios que se leen bien con una mano, en cualquier pantalla y sin instalar nada.</p>
            </article>
            <article className="rounded-3xl bg-white/70 p-7 ring-1 ring-sand-line md:col-span-2">
              <Icon d={I.shield} />
              <h3 className="mt-5 font-display text-2xl text-brand-deep">Alérgenos</h3>
              <p className="mt-2 text-base leading-7 text-ink/75">Marca los alérgenos de cada plato y se muestran con claridad.</p>
              <p className="mt-4 flex flex-wrap gap-1.5">
                {['Gluten', 'Lácteos', 'Frutos secos', 'Huevo'].map((t) => (
                  <span className="rounded-full bg-mustard/30 px-2.5 py-1 text-xs font-semibold text-ink/80" key={t}>
                    {t}
                  </span>
                ))}
              </p>
            </article>
            <article className="rounded-3xl bg-sand-deep p-7 md:col-span-2">
              <Icon d={I.globe} />
              <h3 className="mt-5 font-display text-2xl text-brand-deep">Traducción automática</h3>
              <p className="mt-2 text-base leading-7 text-ink/75">Tu carta en 5 idiomas, traducida sola cada vez que la cambias.</p>
            </article>
            <article className="rounded-3xl bg-white/70 p-7 ring-1 ring-sand-line md:col-span-2">
              <Icon d={I.upload} />
              <h3 className="mt-5 font-display text-2xl text-brand-deep">Importa tu carta</h3>
              <p className="mt-2 text-base leading-7 text-ink/75">Sube el PDF o una foto de tu carta actual y la convertimos en platos editables.</p>
            </article>
            <article className="rounded-3xl bg-olive p-7 text-sand md:col-span-3">
              <Icon d={I.chart} light />
              <h3 className="mt-5 font-display text-2xl">Estadísticas de visitas</h3>
              <p className="mt-2 text-base leading-7 text-sand/85">Sabe cuánta gente mira tu carta y cuándo, para decidir con datos y no a ojo.</p>
              <div aria-hidden className="mt-5 flex h-14 items-end gap-1.5">
                {[30, 45, 38, 60, 52, 80, 95].map((h, i) => (
                  <span className="flex-1 rounded-t bg-mustard/90" key={i} style={{ height: `${h}%` }} />
                ))}
              </div>
            </article>
            <article className="rounded-3xl bg-white/70 p-7 ring-1 ring-sand-line md:col-span-3">
              <Icon d={I.print} />
              <h3 className="mt-5 font-display text-2xl text-brand-deep">PDF imprimible</h3>
              <p className="mt-2 text-base leading-7 text-ink/75">¿Quieres también carta en papel? Descarga tu carta en PDF lista para imprimir, siempre con los datos actualizados.</p>
            </article>
          </div>
        </div>
      </section>

      {/* PRECIOS */}
      <section className="scroll-mt-16 bg-sand-deep/70 py-16 sm:py-24" id="precios">
        <div className={container}>
          <h2 className="font-display text-3xl tracking-tight text-brand-deep sm:text-4xl">Planes y precios</h2>
          <p className="mt-4 max-w-prose text-base leading-7 text-ink/75">
            Elige tu plan, paga mes a mes o ahorra con el pago anual. Prueba gratuita de {trialDays} días, sin cobro hasta que termine.
          </p>

          {list.length === 0 ? (
            <div className="mt-10 rounded-3xl bg-white/70 p-10 text-center ring-1 ring-sand-line">
              <p className="font-display text-2xl text-brand-deep">Próximamente</p>
              <p className="mt-2 text-base text-ink/70">Estamos preparando los planes. Vuelve en unos días.</p>
            </div>
          ) : (
            <>
              <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {list.map(({ plan, trial, year }) => {
                  const saving = year ? plan.priceCents * 12 - year : 0;
                  const feats = lines(plan.features);
                  return (
                    <article className="flex min-w-0 flex-col rounded-3xl bg-white p-7 shadow-sm ring-1 ring-sand-line" key={plan.id}>
                      <h3 className="font-display text-2xl text-brand-deep">{plan.name}</h3>
                      {plan.description ? <p className="mt-1 break-words text-base leading-6 text-ink/70">{plan.description}</p> : null}
                      <p className="mt-5 flex items-baseline gap-1.5">
                        <span className="font-display text-5xl tracking-tight text-ink">{formatPrice(plan.priceCents)}</span>
                        <span className="text-base text-ink/65">/ mes + IVA</span>
                      </p>
                      {year ? (
                        <p className="mt-2 text-base text-ink/80">
                          o <b className="tabular-nums">{formatPrice(year)}</b> al año
                          {saving > 0 ? (
                            <span className="ml-2 inline-block rounded-full bg-olive/15 px-2.5 py-0.5 text-sm font-semibold text-olive">
                              Ahorras {formatPrice(saving)}
                            </span>
                          ) : null}
                        </p>
                      ) : null}
                      <ul className="mt-6 grid gap-2.5 border-t border-sand-line pt-6 text-base leading-6">
                        <li className="flex gap-2.5">
                          <Check />
                          <span>{plan.maxItems === 0 ? 'Platos ilimitados' : `Hasta ${plan.maxItems} platos`}</span>
                        </li>
                        {feats.map((f) => (
                          <li className="flex min-w-0 gap-2.5" key={f}>
                            <Check />
                            <span className="min-w-0 break-words">{f}</span>
                          </li>
                        ))}
                        <li className="flex gap-2.5 font-semibold text-brand-deep">
                          <Check />
                          <span>{trial > 0 ? `${trial} días de prueba gratuita` : 'Sin prueba gratuita'}</span>
                        </li>
                      </ul>
                      <div className="mt-auto grid gap-2 pt-7">
                        <Link className={btnPrimary} href={`/empezar?plan=${plan.id}`}>
                          Empezar prueba gratuita
                        </Link>
                        {year ? (
                          <Link className={btnSecondary} href={`/empezar?plan=${plan.id}&interval=year`}>
                            Empezar prueba gratuita · anual
                          </Link>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>

              {list.length > 1 ? (
                <div className="mt-10 hidden overflow-hidden rounded-3xl bg-white ring-1 ring-sand-line md:block">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">Comparativa de planes</caption>
                    <thead className="bg-sand-deep/60 text-brand-deep">
                      <tr>
                        <th className="px-5 py-4 font-display text-lg" scope="col">Comparativa</th>
                        {list.map(({ plan }) => (
                          <th className="px-5 py-4 font-display text-lg" key={plan.id} scope="col">{plan.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-line">
                      {[
                        { label: 'Precio mensual', cell: (x: (typeof list)[number]) => formatPrice(x.plan.priceCents) },
                        { label: 'Precio anual', cell: (x: (typeof list)[number]) => (x.year ? formatPrice(x.year) : '—') },
                        { label: 'Ahorro con el pago anual', cell: (x: (typeof list)[number]) => (x.year && x.plan.priceCents * 12 > x.year ? formatPrice(x.plan.priceCents * 12 - x.year) : '—') },
                        { label: 'Platos en la carta', cell: (x: (typeof list)[number]) => (x.plan.maxItems === 0 ? 'Ilimitados' : `Hasta ${x.plan.maxItems}`) },
                        { label: 'Prueba gratuita', cell: (x: (typeof list)[number]) => (x.trial > 0 ? `${x.trial} días` : 'No') },
                      ].map((r) => (
                        <tr key={r.label}>
                          <th className="px-5 py-3.5 font-medium text-ink/70" scope="row">{r.label}</th>
                          {list.map((x) => (
                            <td className="px-5 py-3.5 tabular-nums" key={x.plan.id}>{r.cell(x)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          )}

          {/* condiciones de la prueba y del cobro */}
          <div className="mt-10 rounded-3xl bg-brand-deep p-7 text-sand sm:p-10">
            <h3 className="font-display text-2xl sm:text-3xl">Prueba de {trialDays} días: así se cobra, sin sorpresas</h3>
            <ul className="mt-6 grid gap-x-10 gap-y-4 text-base leading-7 md:grid-cols-2">
              {[
                'Introduces la tarjeta en una página de pago segura de Stripe al crear la cuenta.',
                'Durante la prueba no se te cobra nada: 0 €.',
                'Al terminar la prueba se cobra automáticamente el precio de tu plan.',
                'Si cancelas desde tu panel antes de que acabe, no pagas nada y mantienes el acceso hasta la fecha de fin.',
                `Si un pago falla, tienes ${grace} días de margen para mantener tu acceso mientras lo solucionas.`,
                'Tus datos nunca se borran al cancelar.',
              ].map((t) => (
                <li className="flex gap-3" key={t}>
                  <Check className="text-mustard" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <Link className={`${btn} bg-mustard text-ink hover:bg-sand`} href="/empezar">
                Empezar prueba gratuita
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* PREGUNTAS */}
      <section className="scroll-mt-16 py-16 sm:py-24" id="preguntas">
        <div className={`${container} grid gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16`}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className="font-display text-3xl tracking-tight text-brand-deep sm:text-4xl">Preguntas frecuentes</h2>
            <p className="mt-4 max-w-prose text-base leading-7 text-ink/75">Lo que suelen preguntarnos antes de empezar la prueba.</p>
          </div>
          <div className="divide-y divide-sand-line rounded-3xl bg-white/70 ring-1 ring-sand-line">
            {faqs.map((f) => (
              <details className="group px-6 py-5" key={f.q}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md font-display text-lg text-brand-deep focus-visible:ring-2 focus-visible:ring-brand/40 [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-brand/10 text-brand transition-transform group-open:rotate-45">
                    <svg className="size-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={2} viewBox="0 0 24 24">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                </summary>
                <p className="mt-3 max-w-prose text-base leading-7 text-ink/75">
                  {f.a === '__GRACE__'
                    ? `Si un cobro falla, no pierdes el acceso de golpe: tienes ${grace} días de margen para actualizar tu método de pago desde tu panel y seguir con tu carta funcionando.`
                    : f.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CIERRE */}
      <section className="bg-brand py-16 text-white sm:py-20">
        <div className={`${container} flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between`}>
          <div className="max-w-xl">
            <h2 className="font-display text-3xl tracking-tight sm:text-4xl">Tu carta digital, lista hoy.</h2>
            <p className="mt-3 text-base leading-7 text-white/85">{trialDays} días gratis, sin cobro durante la prueba y cancelación cuando quieras.</p>
          </div>
          <div className="flex flex-col items-start gap-3 md:items-end">
            <Link className={`${btn} bg-white text-brand-deep hover:bg-sand`} href="/empezar">
              Empezar prueba gratuita
            </Link>
            <p className="text-sm text-white/85">
              ¿Ya eres cliente?{' '}
              <Link className="font-semibold underline underline-offset-4" href="/login">
                Entrar
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function Check({ className = 'text-olive' }: { className?: string }) {
  return (
    <svg aria-hidden className={`mt-0.5 size-5 shrink-0 ${className}`} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} viewBox="0 0 24 24">
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  );
}

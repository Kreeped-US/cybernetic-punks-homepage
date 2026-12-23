// app/weapons/[slug]/page.js
//
// Weapon detail page - one template that serves every weapon in
// weapon_stats. No generateStaticParams (and dynamic = 'force-dynamic'),
// so every weapon in the DB automatically gets a page with zero
// maintenance - new weapons "just work" the day they're added.
//
// SLUG HANDLING: weapon_stats has no slug column, so we derive the slug
// from the name (lowercase, non-alphanumeric runs -> single hyphen).
// Because names have spaces/numbers/symbols ("KKV-9SD", "Misriah 2442"),
// we can't reverse a slug back to a name by a simple rule. So on the way
// IN we fetch all weapons, derive each one's slug, and find the match.
//
// SEO: per-weapon title/description/canonical + BreadcrumbList, WebPage
// (with weapon stats on mainEntity) JSON-LD - mirrors the
// shell detail page so weapons rank for "[weapon name] Marathon stats".
//
// UPDATED June 4, 2026 - on-page SEO audit pass:
//   1. Weapon stat block (damage, fire rate, magazine, precision, range,
//      aim assist, ammo, firing mode, rarity) exposed as schema.org
//      PropertyValue pairs on the WebPage's mainEntity Thing - structured
//      signal for "marathon [weapon] stats" spec-intent queries.
//      (First attempt used a Product schema; Google rejects Product without
//      commerce fields, so the stats moved to mainEntity, which validates.)
//   2. Description now leads with a real concrete spec (e.g. fire rate)
//      when available, instead of generic "stats, fire rate, magazine".
//   3. dateModified is OMITTED when there is no real date (was falling
//      back to new Date() on every crawl - a false freshness signal).
//   4. OG/Twitter image is the weapon's own art when it has one, falling
//      back to the Marathon weapons card (official-logo generated OG) -
//      better Reddit/Discord/X link shares.
// Page structure + WeaponDetailClient are unchanged.

import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { entitySlugFor } from '@/lib/coverage';
import { provenanceBadge } from '@/lib/marathon/provenanceBadge';
import WeaponDetailClient from './WeaponDetailClient';
import UpdateNotice from '@/components/marathon/UpdateNotice';
import { findUpdateNotice, findRangeOpticNotice } from '@/lib/marathon/updateNotices';
// Brief 588: the Update 1.3.0.1 Range notice, on the Magnum MC and M77 Assault Rifle pages only.
import RangeOpticNotice from '@/components/marathon/RangeOpticNotice';
import { safeJsonLd } from '@/lib/security/safeJsonLd';

export const dynamic = 'force-dynamic';

// Fetch all weapon names + slugs once, find the one matching this URL slug.
// Returns the exact DB name (e.g. "Magnum MC") or null.
async function resolveWeaponName(slug) {
  var { data } = await supabase.from('weapon_stats').select('name').eq('game_slug', 'marathon'); // scope: Marathon weapons only
  if (!data) return null;
  var match = data.find(function(w) { return entitySlugFor('weapon', w.name) === slug; });
  return match ? match.name : null;
}

// Build a short, concrete spec phrase for the meta description, leading with
// the stat that best matches search intent for the weapon type. Returns ''
// when no usable stat exists, so the description degrades gracefully.
function specPhrase(weapon) {
  var bits = [];
  if (weapon.fire_rate != null) bits.push(weapon.fire_rate + ' RPM');
  if (weapon.weapon_type) bits.push(weapon.weapon_type);
  if (weapon.ammo_type) bits.push('(' + weapon.ammo_type + ')');
  return bits.join(' ');
}

export async function generateMetadata({ params }) {
  var slug = (await params).slug;
  var weaponName = await resolveWeaponName(slug);
  if (!weaponName) return { title: 'Weapon Not Found' };

  var { data: weapon } = await supabase
    .from('weapon_stats')
    .select('name, weapon_type, rarity, ammo_type, notes, fire_rate, image_filename')
    .eq('name', weaponName)
    .eq('game_slug', 'marathon')
    .single();
  if (!weapon) return { title: 'Weapon Not Found' };

  var typeLabel = weapon.weapon_type ? weapon.weapon_type : 'Weapon';

  // Title leads with "Marathon [Weapon]" - the literal search pattern.
  // No '| Cybernetic Punks' suffix; the layout title.template appends it.
  var title = 'Marathon ' + weapon.name + ' - ' + typeLabel + ' Stats, Tier & Builds';

  // Description leads with a real spec ("1200 RPM SMG (Aggressive Ammo)")
  // when we have one, then the value proposition. Falls back to the generic
  // line for weapons with no stats populated yet.
  var spec = specPhrase(weapon);
  var desc;
  if (spec) {
    desc = 'Marathon ' + weapon.name + ' - ' + spec
      + '. Meta tier, recommended builds, damage, magazine, range, and unique variants for the ' + weapon.name + '.';
  } else {
    desc = 'Marathon ' + weapon.name + ' guide - '
      + (weapon.weapon_type ? weapon.weapon_type + ' ' : '')
      + (weapon.ammo_type ? '(' + weapon.ammo_type + ') ' : '')
      + 'stats, meta tier, recommended builds, and unique variants. Damage, fire rate, magazine, and range for the ' + weapon.name + '.';
  }

  // Per-weapon OG image when the weapon has art; generic fallback otherwise.
  var ogImage = weapon.image_filename
    ? 'https://cyberneticpunks.com/images/weapons/' + weapon.image_filename
    : 'https://cyberneticpunks.com/marathon/weapons/opengraph-image';

  return {
    // `absolute` drops the root '%s | Cybernetic Punks' suffix (18 chars).
    // Keyword-competitive detail route: the entity name and its qualifiers
    // need the whole ~60 char budget. Same call as /intel/[slug] and /dmz.
    title: { absolute: title },
    description: desc,
    openGraph: {
      title: title + ' | Cybernetic Punks',
      description: desc,
      url: 'https://cyberneticpunks.com/marathon/weapons/' + slug,
      siteName: 'Cybernetic Punks',
      type: 'website',
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      site: '@Cybernetic87250',
      title: 'Marathon ' + weapon.name + ' - Stats & Tier',
      description: 'Stats, meta tier, builds, and unique variants for the ' + weapon.name + '.',
      images: [ogImage],
    },
    alternates: { canonical: 'https://cyberneticpunks.com/marathon/weapons/' + slug },
  };
}

export default async function WeaponDetailPage({ params }) {
  var slug = (await params).slug;
  var weaponName = await resolveWeaponName(slug);
  if (!weaponName) notFound();

  // Fetch the weapon, its meta tier, unique variants based on it, DEXTER
  // builds + articles mentioning it, and the full weapon list for the
  // "other weapons" nav - all in parallel.
  var [weaponRes, metaTierRes, uniquesRes, dexterPicksRes, articlesRes, allWeaponsRes] = await Promise.all([
    supabase.from('weapon_stats').select('*').eq('name', weaponName).eq('game_slug', 'marathon').single(),

    supabase.from('meta_tiers').select('tier, trend, note, updated_at').eq('name', weaponName).eq('type', 'weapon').maybeSingle(),

    // Unique variants whose base_weapon is this weapon (cross-link to /uniques)
    supabase.from('unique_weapons').select('name, slug, rarity, lore_tagline, acquisition_source').eq('base_weapon', weaponName).order('rarity'),

    // DEXTER builds that tag this weapon
    supabase
      .from('feed_items')
      .select('id, headline, slug, ce_score, thumbnail, created_at')
      .eq('editor', 'DEXTER')
      .eq('is_published', true)
      .eq('game_slug', 'marathon')
      .contains('tags', [entitySlugFor('weapon', weaponName)])
      .order('ce_score', { ascending: false })
      .limit(3),

    // Other editors' articles mentioning this weapon
    supabase
      .from('feed_items')
      .select('id, headline, slug, editor, thumbnail, created_at')
      .eq('is_published', true)
      .eq('game_slug', 'marathon')
      .contains('tags', [entitySlugFor('weapon', weaponName)])
      .in('editor', ['CIPHER', 'NEXUS', 'GHOST', 'MIRANDA'])
      .order('created_at', { ascending: false })
      .limit(6),

    supabase.from('weapon_stats').select('name, weapon_type').eq('game_slug', 'marathon'),
  ]);

  var weapon = weaponRes.data;
  if (!weapon) notFound();

  // Derive the clean provenance badge SERVER-SIDE, then drop the raw internal verified_source so it
  // is never serialized into the client-prop payload (view-source). The stored DB value is untouched.
  var provenance = provenanceBadge(weapon.verified, weapon.verified_source);
  delete weapon.verified_source;

  var metaTier = metaTierRes.data;
  var uniques = (uniquesRes.data || []).map(function(u) {
    return { ...u, slug: u.slug || entitySlugFor('weapon', u.name) };
  });
  var dexterPicks = dexterPicksRes.data || [];
  var articles = articlesRes.data || [];

  // Other weapons of the same type, for the bottom nav (max 6).
  var allWeapons = allWeaponsRes.data || [];
  var otherWeapons = allWeapons
    .filter(function(w) { return w.name !== weaponName && w.weapon_type === weapon.weapon_type; })
    .slice(0, 6)
    .map(function(w) { return { name: w.name, slug: entitySlugFor('weapon', w.name), weapon_type: w.weapon_type }; });

  // --- FAQ ITEMS ----------------
  var faqItems = [];
  if (metaTier) {
    faqItems.push({
      q: 'Is the ' + weaponName + ' good in Marathon?',
      a: 'The ' + weaponName + ' is currently ' + metaTier.tier + '-Tier in the Marathon meta.' + (metaTier.note ? ' ' + metaTier.note : ''),
    });
  }
  if (weapon.weapon_type && weapon.ammo_type) {
    faqItems.push({
      q: 'What type of weapon is the ' + weaponName + '?',
      a: 'The ' + weaponName + ' is a ' + weapon.weapon_type + ' that uses ' + weapon.ammo_type + ' in Marathon.',
    });
  }
  if (uniques.length > 0) {
    faqItems.push({
      q: 'Are there unique versions of the ' + weaponName + '?',
      a: 'Yes - the ' + weaponName + ' has ' + uniques.length + ' unique variant' + (uniques.length !== 1 ? 's' : '') + ': ' + uniques.map(function(u) { return u.name; }).join(', ') + '.',
    });
  }

  // --- JSON-LD SCHEMAS (mirror the shell page) ------------------
  var breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://cyberneticpunks.com' },
      { '@type': 'ListItem', position: 2, name: 'Meta', item: 'https://cyberneticpunks.com/marathon/meta' },
      { '@type': 'ListItem', position: 3, name: weaponName, item: 'https://cyberneticpunks.com/marathon/weapons/' + slug },
    ],
  };

  // Honest freshness: use the meta-tier date, else the newest article date,
  // else nothing. We do NOT fall back to "now" - that would falsely report
  // the page as freshly modified on every crawl.
  var lastModified = (metaTier && metaTier.updated_at)
    || (articles[0] && articles[0].created_at)
    || null;

  // The weapon itself, as the page's main entity -- a plain schema.org Thing
  // (name/description/image only). SCHEMA HISTORY (do not re-litigate): this
  // ping-ponged Product -> Thing -> Product because it tried to carry a stat
  // block via `additionalProperty`, and NEITHER single type works with it:
  // Product without offers/review/aggregateRating is rejected ("needs commerce
  // fields") and a game weapon has none (adding them would be fabricated data);
  // `additionalProperty` is not valid on Thing (schema.org domain is Product/
  // Place), so Thing+additionalProperty was rejected too. The durable fix is to
  // DROP additionalProperty entirely -- the stats already render in visible HTML
  // (WeaponDetailClient), Google never surfaced these PropertyValues as a rich
  // result, and a bare Thing (name/description/image) validates with no
  // requirements. No commerce fields, no fabricated rating/price/review.
  var weaponEntity = {
    '@type': 'Thing',
    name: weaponName,
    description: 'The ' + weaponName + ' is a ' + (weapon.weapon_type || 'weapon')
      + (weapon.ammo_type ? ' using ' + weapon.ammo_type : '')
      + ' in Marathon, Bungie\'s extraction shooter.'
      + (metaTier ? ' Currently ' + metaTier.tier + '-Tier in the meta.' : ''),
  };
  if (weapon.image_filename) {
    weaponEntity.image = 'https://cyberneticpunks.com/images/weapons/' + weapon.image_filename;
  }

  var webPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Marathon ' + weaponName + ' - Stats, Tier & Builds',
    description: 'Stats, meta tier, recommended builds, and unique variants for the ' + weaponName + ' in Marathon.',
    url: 'https://cyberneticpunks.com/marathon/weapons/' + slug,
    mainEntity: weaponEntity,
    publisher: {
      '@type': 'Organization',
      name: 'Cybernetic Punks',
      url: 'https://cyberneticpunks.com',
    },
  };
  if (lastModified) {
    webPageSchema.dateModified = lastModified;
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(webPageSchema) }} />

      <WeaponDetailClient
        weapon={weapon}
        provenance={provenance}
        weaponName={weaponName}
        slug={slug}
        metaTier={metaTier}
        uniques={uniques}
        dexterPicks={dexterPicks}
        articles={articles}
        otherWeapons={otherWeapons}
        faqItems={faqItems}
        updateNotice={findUpdateNotice('/marathon/weapons/' + slug) ? <UpdateNotice noticeKey={'/marathon/weapons/' + slug} /> : null}
        rangeNotice={findRangeOpticNotice('/marathon/weapons/' + slug) ? <RangeOpticNotice noticeKey={'/marathon/weapons/' + slug} /> : null}
      />
    </>
  );
}
from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
XML_PATH = ROOT / 'Wixoss TCG.xml'
OUTPUT_PATH = ROOT / 'public' / 'cards.json'


def slugify(value: str) -> str:
    slug = re.sub(r'[^a-z0-9]+', '-', value.lower()).strip('-')
    return slug or 'card'


def parse_colors(colors: str | None) -> list[str]:
    if not colors:
        return []
    return [code for code in ('W', 'U', 'B', 'R', 'G', 'C') if code in colors]


def parse_formats(prop: dict[str, str]) -> list[str]:
    formats: list[str] = []
    for key in ('format-allstar', 'format-key', 'format-diva'):
        if prop.get(key) == 'legal':
            formats.append(key.replace('format-', ''))
    return formats


def get_base_type(maintype: str) -> str:
    """Normalize maintype to a clean base card type."""
    if not maintype:
        return ''
    upper = maintype.upper().strip()
    # Handle explicit assist type
    if 'ASSIST' in upper:
        return 'ASSIST'
    # Take the part before the first | or -
    first = re.split(r'[|]', upper)[0].strip()
    known = {'LRIG', 'SIGNI', 'SPELL', 'PIECE', 'KEY', 'ARTS', 'RESONA'}
    if first in known:
        return first
    # Fuzzy fallback
    for k in known:
        if k in upper:
            return k
    return first


def get_lrig_type(maintype: str, subtype: str) -> str:
    """Extract the LRIG type (Tama, Umr, Iona, etc.) for LRIG/ASSIST cards."""
    base = get_base_type(maintype)
    if base not in ('LRIG', 'ASSIST'):
        return ''
    if not subtype:
        return ''
    # Strip parenthetical suffixes like (KS), (DS), (SP04)
    clean = re.sub(r'\s*\([^)]*\)\s*', ' ', subtype).strip()
    # Strip [bracket] suffixes
    clean = re.sub(r'\s*\[[^\]]*\]\s*', ' ', clean).strip()
    # Strip " Limited" from end
    clean = re.sub(r'\s+Limited\s*$', '', clean, flags=re.IGNORECASE).strip()
    return clean


def get_signi_class(maintype: str, subtype: str) -> str:
    """Extract the SIGNI class (War Spirit: Armed, Nature Spirit: Cosmos, etc.)."""
    base = get_base_type(maintype)
    if base not in ('SIGNI', 'RESONA'):
        return ''
    if not subtype:
        return ''
    # Take everything before " - " (LRIG limitation suffix)
    class_part = subtype.split(' - ')[0].strip()
    # Strip trailing (DS), (KS), etc.
    class_part = re.sub(r'\s*\([^)]*\)\s*$', '', class_part).strip()
    # Strip [bracket] suffixes
    class_part = re.sub(r'\s*\[[^\]]*\]\s*$', '', class_part).strip()
    return class_part


def parse_cards() -> list[dict]:
    tree = ET.parse(XML_PATH)
    cards_root = tree.getroot().find('cards')
    if cards_root is None:
        return []

    items: list[dict] = []
    seen_ids: set[str] = set()

    for card in cards_root.findall('card'):
        name = (card.findtext('name') or '').strip()
        text = (card.findtext('text') or '').strip()

        prop_node = card.find('prop')
        prop: dict[str, str] = {}
        if prop_node is not None:
            for child in prop_node:
                if child.text:
                    prop[child.tag] = child.text.strip()

        maintype = prop.get('maintype', '').strip()
        raw_type = prop.get('type', '').strip()
        subtype = prop.get('subtype', '').strip()
        if not subtype and raw_type and '- ' in raw_type:
            subtype = '- '.join(raw_type.split('- ')[1:]).strip()

        base_type = get_base_type(maintype)
        lrig_type = get_lrig_type(maintype, subtype)
        signi_class = get_signi_class(maintype, subtype)

        set_nodes = card.findall('set')
        if not set_nodes:
            set_nodes = [ET.Element('set')]

        for index, set_node in enumerate(set_nodes):
            set_code = (set_node.text or '').strip()
            pic_url = (set_node.attrib.get('picURL') or '').strip()
            file_name = pic_url.rsplit('/', 1)[-1] if pic_url else ''
            card_code = file_name.rsplit('.', 1)[0] if file_name else f'card-{len(items)+1}'

            unique_base = card_code.lower().strip() or f'card-{len(items)+1}'
            unique_id = unique_base
            dup_idx = 1
            while unique_id in seen_ids:
                dup_idx += 1
                unique_id = f'{unique_base}-{dup_idx}'
            seen_ids.add(unique_id)

            slug = slugify(f'{name}-{card_code}')
            if dup_idx > 1:
                slug = f'{slug}-{dup_idx}'

            item = {
                'id': unique_id,
                'slug': slug,
                'name': name,
                'setCode': set_code,
                'cardCode': card_code,
                'maintype': maintype,
                'baseType': base_type,
                'type': raw_type,
                'subtype': subtype,
                'lrigType': lrig_type,
                'signiClass': signi_class,
                'colors': parse_colors(prop.get('colors')),
                'text': text,
                'formats': parse_formats(prop),
                'image': {
                    'externalUrl': pic_url,
                    'fileName': file_name,
                },
            }
            items.append(item)

            if index == 0 and not pic_url:
                break

    return items


def main() -> None:
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    cards = parse_cards()
    OUTPUT_PATH.write_text(json.dumps(cards, ensure_ascii=False), encoding='utf-8')
    print(f'Wrote {len(cards)} cards to {OUTPUT_PATH}')


if __name__ == '__main__':
    main()

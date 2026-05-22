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
    color_map = {
        'W': 'W',
        'U': 'U',
        'B': 'B',
        'R': 'R',
        'G': 'G',
        'C': 'C',
    }
    return [code for code in color_map if code in colors]


def parse_formats(prop: dict[str, str]) -> list[str]:
    formats: list[str] = []
    for key in ('format-allstar', 'format-key', 'format-diva'):
        if prop.get(key) == 'legal':
            formats.append(key.replace('format-', ''))
    return formats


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
        subtype = prop.get('subtype', '').strip()
        if not subtype and 'type' in prop and '- ' in prop['type']:
            subtype = '- '.join(prop['type'].split('- ')[1:]).strip()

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
            duplicate_index = 1
            while unique_id in seen_ids:
                duplicate_index += 1
                unique_id = f'{unique_base}-{duplicate_index}'
            seen_ids.add(unique_id)

            slug = slugify(f'{name}-{card_code}')
            item = {
                'id': unique_id,
                'slug': slug if unique_id == unique_base else f'{slug}-{duplicate_index}',
                'name': name,
                'setCode': set_code,
                'cardCode': card_code,
                'maintype': maintype,
                'type': prop.get('type', '').strip(),
                'subtype': subtype,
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

from uu import Error
import xml.etree
import xml.etree.ElementTree
import xml.parsers
from card_models import *
import json
import xml
import jsonpickle
class db:
    __slots__ = ('allCards')
    def __init__(self) -> None:
        self.allCards = db.createallCards()
    def costConverter(string:str) -> Cost:
        if string is None:
            return Cost(0,0,0,0,0,0)
        elif (len(string) == 4 and string.find('-') != -1):
            return Cost(int(string[0]),0,0,0,0,0)
        try: 
            cost = string.split('- ')[1]
        except IndexError:
            cost = string
        black = cost.count('B')
        blue = cost.count('U')
        white = cost.count('W')
        green = cost.count('G')
        red = cost.count('R')
        colorless = cost[0]
        try:
            colorless = int(colorless)
            return Cost(colorless,white,black,green,red,blue)
        except:
            return Cost(0,white,black,green,red,blue)
        
            
            
        
    def timeConverter(string:str) -> Timing:
        match string:
            case "Main Phase":
                return Timing.main
            case "Main Phase\r\nAttack Phase":
                return Timing.main_attack
            case "Attack Phase":
                return Timing.attack
            case "Main Phase\r\nSpell Cut-In":
                return Timing.main_spell
            case "Main Phase\nAttack Phase":
                return Timing.main_attack
            
        raise Exception("Error reading play timing: "+repr(string))
    def artsTimeConverter(string: str) -> Timing:
        if string ==  'When a SIGNI on your field is about to be vanished Cut-In':
            return Timing.other
        if string.find('Main Phase') != -1: 
            if string.find('Attack Phase') != -1:
                if string.find('Spell Cut-In') != -1:
                    return Timing.main_attack_spell
                else:
                    return Timing.main_attack
            else:
                if string.find('Spell Cut-In') != -1:
                    return Timing.main_spell
                return Timing.main
        else:
            if string.find('Attack Phase') != -1:
                if string.find('Spell Cut-In') != -1:
                    return Timing.attack_spell
                else:
                    return Timing.attack
            else:
                if string.find('Spell Cut-In') != -1:
                    return Timing.spell
                else:
                    raise Exception("Error reading Art timing: "+repr(string))
            
    def colorConverter(string:str) -> list:
        colorList:list = []
        if string.__contains__('W'):
            colorList.append(Color.white)
        if string.__contains__('U'):
            colorList.append(Color.blue)
        if string.__contains__('C'):
            colorList.append(Color.colorless)
        if string.__contains__('B'):
            colorList.append(Color.black)
        if string.__contains__('R'):
            colorList.append(Color.red)
        if string.__contains__('G'):
            colorList.append(Color.green)
        return colorList
    def limitConverter(string:str):
        match string:
            case '+ 1':
                return 1
    def cardParser(card:dict) -> Card:
        int = 'none'
        name = card["name"]
        cardText = card.get("text") or ''
        artist = 'none'
        card_set = card["set"]
        color = 'none'
        image = card['image']
        subtype = card.get('subtype') or ''
        if not subtype and card.get('type'):
            parts = card['type'].split('- ')
            if len(parts) > 1:
                subtype = '- '.join(parts[1:])
        formats = set()
        if card.get('format-allstar') == 'legal': formats.add('as')
        if card.get('format-key') == 'legal': formats.add('key')
        if card.get('format-diva') == 'legal': formats.add('diva')
        return Card(int, card_set, name, color, CardType.piece, artist, cardText, image, subtype, formats)
        


    def pieceParser(card:dict) -> Piece:
        cardparsed = db.cardParser(card)
        cardparsed:Card
        cost = db.costConverter(card["manacost"])
        try:
            timing = db.timeConverter(card['text'].split('se Timing [')[1].split(']')[0])
        except IndexError:
            try:
                timing = db.timeConverter(card['text'].split('se Timing: [')[1].split(']')[0])
            except:
                timing = Timing.main
        result = Piece(cardparsed.id,cardparsed.set,cardparsed.name,cardparsed.color,CardType.piece,cardparsed.artist,cardparsed.textBox,cost,timing,cardparsed.image)
        result.formats = cardparsed.formats
        return result
    def artParser(card:dict) -> Piece:
        cardparsed = db.cardParser(card)
        cardparsed:Card
        cost = db.costConverter(card["manacost"])
        try:
            timing = db.artsTimeConverter(card['text'].split('se Timing [')[1].split(']')[0])
        except IndexError:
            try:
                timing = db.artsTimeConverter(card['text'].split('se Timing: [')[1].split(']')[0])
            except:
                timing = Timing.main
        result = Art(cardparsed.id,cardparsed.set,cardparsed.name,cardparsed.color,CardType.piece,cardparsed.artist,cardparsed.textBox,cost,timing,cost,timing,cardparsed.image)
        result.formats = cardparsed.formats
        return result
    def ressonaParser(card:dict):
        cardparsed = db.cardParser(card)
        power = card["pt"]
        level = int(card["cmc"])
        lifeburst = None
        clas = card['type'].split('- ')[1]
        result = Ressona(cardparsed.id,cardparsed.set,cardparsed.name,cardparsed.color,CardType.ressona,cardparsed.artist,cardparsed.textBox,power,lifeburst,level,cardparsed.image,clas,cardparsed.subtype)
        result.formats = cardparsed.formats
        return result
    def signiParser(card:dict):
        cardparsed = db.cardParser(card)
        power = card["pt"]
        if "Power" in card["cmc"]:
            print(card['cmc'])
            level = 0
        else:
            level = int(card["cmc"])
        burst:str = card['type']
        if 'SIGNI|LB' in burst:
            lifeburst = card['text'].split('[Life Burst]:')[0]
            lifeburst = card['text'].split('[Life Burst]:')[1]
        else:
            lifeburst = None
        clas = card['type'].split('- ')[1]
        result = Signi(cardparsed.id,cardparsed.set,cardparsed.name,cardparsed.color,CardType.signi,cardparsed.artist,cardparsed.textBox,power,lifeburst,level,cardparsed.image,clas,cardparsed.subtype)
        result.formats = cardparsed.formats
        return result
    def assistParser(card:dict):
        cardparsed = db.cardParser(card)
        if "manacost" in card:
            if "-" in card["manacost"]:
                cost = db.costConverter(card["manacost"].split("-")[1])
            else:
                raise Error("invalid")
        else:
            cost = db.costConverter(card["cost"])
        timing = db.timeConverter(card["guard_coin_timing"])
        limit = db.limitConverter(card['limits'])
        level = int(card['level'])
        result = Assist(cardparsed.id,cardparsed.set,cardparsed.name,cardparsed.color,CardType.assist,cardparsed.artist,cardparsed.textBox,limit,level,cost,timing,cardparsed.image)
        result.formats = cardparsed.formats
        return result
    def lrigParser(card:dict):
        cardparsed = db.cardParser(card)
        cost = db.costConverter(card["manacost"])
        limit = db.limitConverter(card['loyalty'])
        level = int(card['cmc'])
        result = Lrig(cardparsed.id,cardparsed.set,cardparsed.name,cardparsed.color,CardType.lrig,cardparsed.artist,cardparsed.textBox,limit,level,cost,cardparsed.image)
        result.formats = cardparsed.formats
        return result
    def spellParser(card:dict,lifeburst=False):
        cardparsed = db.cardParser(card)
        cost = db.costConverter(card["manacost"])
        if (lifeburst):
            lifeburst = card['text'].split('[Life Burst]:')[1]
        else:
            lifeburst = None
        result = Spell(cardparsed.id,cardparsed.set,cardparsed.name,cardparsed.color,CardType.spell,cardparsed.artist,cardparsed.textBox,cost,cardparsed.image,cardparsed.subtype,lifeburst)
        result.formats = cardparsed.formats
        return result
    def keyParser(card:dict) -> Key:
        cardparsed = db.cardParser(card)
        cardparsed:Card
        cost = db.costConverter(card["manacost"])
        try:
            timing = db.timeConverter(card['text'].split('se Timing [')[1].split(']')[0])
        except IndexError:
            try:
                timing = db.timeConverter(card['text'].split('se Timing: [')[1].split(']')[0])
            except:
                timing = Timing.main
        result = Key(cardparsed.id,cardparsed.set,cardparsed.name,cardparsed.color,CardType.key,cardparsed.artist,cardparsed.textBox,None,None,cost,timing,cardparsed.image)
        result.formats = cardparsed.formats
        return result





    def createallCards() -> list:
        
        allCards = list() 
        tree = xml.etree.ElementTree.parse('Wixoss TCG.xml')
        
        for card in tree.getroot().find('cards').findall('card'):
            tag_to_val = dict()
            for tag in card.find('prop'):
                    tag_to_val[tag.tag] =  tag.text
            for tag in card:
                
              
                tag_to_val[tag.tag] =  tag.text
                
               
            
                
            try:
                maintype = tag_to_val['maintype']
            except KeyError:
                print(f"Skipping card with missing maintype: {tag_to_val.get('name', 'UNKNOWN')}")
                continue
            maintype_norm = maintype.strip().upper()
            image_urls = [set_elem.attrib['picURL'] for set_elem in card.findall("set") if 'picURL' in set_elem.attrib]
            for pic in image_urls:
                tag_to_val['image'] = pic.split('/')[-1]
                # Robust type matching
                if maintype_norm == "PIECE":
                    allCards.append(db.pieceParser(tag_to_val))
                elif maintype_norm == "LRIG|ASSIST":
                    allCards.append(db.assistParser(tag_to_val))
                elif maintype_norm == "SPELL":
                    allCards.append(db.spellParser(tag_to_val))
                elif maintype_norm == "SPELL|LB":
                    allCards.append(db.spellParser(tag_to_val,True))
                elif maintype_norm == "SIGNI":
                    allCards.append(db.signiParser(tag_to_val))
                elif maintype_norm == "SIGNI|LB":
                    allCards.append(db.signiParser(tag_to_val))
                elif maintype_norm == "LRIG":
                    allCards.append(db.lrigParser(tag_to_val))
                elif maintype_norm == "RESONA":
                    allCards.append(db.ressonaParser(tag_to_val))
                elif maintype_norm == "ARTS":
                    allCards.append(db.artParser(tag_to_val))
                elif maintype_norm == "KEY":
                    allCards.append(db.keyParser(tag_to_val))
                else:
                    print(f"Unknown maintype '{maintype}' for card: {tag_to_val.get('name', 'UNKNOWN')}")
        return allCards

if (__name__ == "__main__"):
    l = db.createallCards()
    import json
    with open('cards.json', 'w', encoding="utf-8") as t:
            t.write("[")
            for card in l:
                card:Card
                t.write(str(jsonpickle.encode(card))+",")
            t.write("]")
   
    
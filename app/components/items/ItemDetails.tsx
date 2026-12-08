import type { ComponentType } from 'react';
import BajjiDetails from './BajjiDetails';
import BhelPuriDetails from './BhelPuriDetails';
import BondaDetails from './BondaDetails';
import DosaDetails from './DosaDetails';
import IdliDetails from './IdliDetails';
import JalebiDetails from './JalebiDetails';
import MasalaVadaDetails from './MasalaVadaDetails';
import MeduVadaDetails from './MeduVadaDetails';
import PakoraDetails from './PakoraDetails';
import PavBhajiDetails from './PavBhajiDetails';
import PesarattuDetails from './PesarattuDetails';
import PuriDetails from './PuriDetails';
import SamosaDetails from './SamosaDetails';
import SevPuriDetails from './SevPuriDetails';
import UpmaDetails from './UpmaDetails';
import VadaDetails from './VadaDetails';

const ITEM_DETAILS: Record<string, ComponentType> = {
  bajji: BajjiDetails,
  'bhel-puri': BhelPuriDetails,
  bonda: BondaDetails,
  dosa: DosaDetails,
  idli: IdliDetails,
  jalebi: JalebiDetails,
  'masala-vada': MasalaVadaDetails,
  'medu-vada': MeduVadaDetails,
  pakora: PakoraDetails,
  'pav-bhaji': PavBhajiDetails,
  pesarattu: PesarattuDetails,
  puri: PuriDetails,
  samosa: SamosaDetails,
  'sev-puri': SevPuriDetails,
  upma: UpmaDetails,
  vada: VadaDetails,
};

export default function ItemDetails({ slug }: { slug: string }) {
  const Details = ITEM_DETAILS[slug];
  return Details ? <Details /> : null;
}

import React from "react";
import { shallow } from "enzyme";
import ProductDetails from "../ProductDetails";
import { PRODUCTS_BY_SLUG } from "../../config/products";
import BajjiDetails from "./BajjiDetails";
import BhelPuriDetails from "./BhelPuriDetails";
import BondaDetails from "./BondaDetails";
import DosaDetails from "./DosaDetails";
import IdliDetails from "./IdliDetails";
import JalebiDetails from "./JalebiDetails";
import MasalaVadaDetails from "./MasalaVadaDetails";
import MeduVadaDetails from "./MeduVadaDetails";
import PakoraDetails from "./PakoraDetails";
import PavBhajiDetails from "./PavBhajiDetails";
import PesarattuDetails from "./PesarattuDetails";
import PuriDetails from "./PuriDetails";
import SamosaDetails from "./SamosaDetails";
import SevPuriDetails from "./SevPuriDetails";
import UpmaDetails from "./UpmaDetails";
import VadaDetails from "./VadaDetails";

const cases: Array<[string, React.FC]> = [
  ["bajji", BajjiDetails],
  ["bhel-puri", BhelPuriDetails],
  ["bonda", BondaDetails],
  ["dosa", DosaDetails],
  ["idli", IdliDetails],
  ["jalebi", JalebiDetails],
  ["masala-vada", MasalaVadaDetails],
  ["medu-vada", MeduVadaDetails],
  ["pakora", PakoraDetails],
  ["pav-bhaji", PavBhajiDetails],
  ["pesarattu", PesarattuDetails],
  ["puri", PuriDetails],
  ["samosa", SamosaDetails],
  ["sev-puri", SevPuriDetails],
  ["upma", UpmaDetails],
  ["vada", VadaDetails],
];

describe("Item detail wrappers", () => {
  it.each(cases)(
    "%s passes the matching product to ProductDetails",
    (slug, Wrapper) => {
      const wrapper = shallow(<Wrapper />);
      expect(wrapper.type()).toBe(ProductDetails);
      expect(wrapper.prop("product")).toEqual(PRODUCTS_BY_SLUG[slug]);
    },
  );
});

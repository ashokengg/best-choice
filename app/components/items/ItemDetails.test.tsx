import React from "react";
import { shallow } from "enzyme";
import ItemDetails from "./ItemDetails";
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

const cases: Array<[string, unknown]> = [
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

describe("ItemDetails", () => {
  it.each(cases)("renders the details component for %s", (slug, Component) => {
    const wrapper = shallow(<ItemDetails slug={slug} />);
    expect(wrapper.type()).toBe(Component);
  });

  it("renders nothing for unknown slugs", () => {
    const wrapper = shallow(<ItemDetails slug="not-a-product" />);
    expect(wrapper.isEmptyRender()).toBe(true);
  });
});

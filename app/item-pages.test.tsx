import React from "react";
import { shallow } from "enzyme";
import BajjiPage from "./bajji/page";
import BondaPage from "./bonda/page";
import DosaPage from "./dosa/page";
import MasalaVadaPage from "./masala-vada/page";
import MeduVadaPage from "./medu-vada/page";
import PuriPage from "./puri/page";
import BajjiDetails from "./components/items/BajjiDetails";
import BondaDetails from "./components/items/BondaDetails";
import DosaDetails from "./components/items/DosaDetails";
import MasalaVadaDetails from "./components/items/MasalaVadaDetails";
import MeduVadaDetails from "./components/items/MeduVadaDetails";
import PuriDetails from "./components/items/PuriDetails";

describe("app item pages", () => {
  it.each([
    ["bajji", BajjiPage, BajjiDetails],
    ["bonda", BondaPage, BondaDetails],
    ["dosa", DosaPage, DosaDetails],
    ["masala-vada", MasalaVadaPage, MasalaVadaDetails],
    ["medu-vada", MeduVadaPage, MeduVadaDetails],
    ["puri", PuriPage, PuriDetails],
  ])("app/%s/page renders its details component", (_slug, Page, Details) => {
    const wrapper = shallow(<Page />);
    expect(wrapper.type()).toBe(Details);
  });
});

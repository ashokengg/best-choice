import React from "react";
import { shallow } from "enzyme";
import AboutPage, { metadata } from "./page";
import { collectText } from "../../testUtils";

describe("app/about page", () => {
  it("exports page metadata", () => {
    expect(metadata.title).toContain("About Us");
    expect(metadata.description).toContain("Lalitha Home Foods");
  });

  it("renders the hero, story, values and closing sections", () => {
    const wrapper = shallow(<AboutPage />);
    const text = collectText(wrapper);
    expect(text).toContain("home.");
    expect(text).toContain("OUR STORY");
    expect(text).toContain("WHAT MATTERS TO US");
    expect(text).toContain("COME ON IN");
  });

  it("links back to the menu", () => {
    const wrapper = shallow(<AboutPage />);
    const links = wrapper.find("Link");
    expect(links.length).toBeGreaterThanOrEqual(2);
    links.forEach((link) => expect(link.prop("href")).toBe("/#menu"));
  });
});

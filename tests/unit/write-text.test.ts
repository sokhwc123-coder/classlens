import { describe, expect, it } from "vitest";
import { countWords, normalizeForMatch, splitSentences, tokenEditRatio, tokenJaccard } from "@/lib/write/text";

describe("countWords", () => {
  it("counts English words, ignoring punctuation", () => {
    expect(countWords("I went to the library, and I read a book!")).toBe(10);
    expect(countWords("")).toBe(0);
    expect(countWords("  ...  ")).toBe(0);
  });
  it("treats contractions and hyphenated words as one", () => {
    expect(countWords("I don't like well-known songs.")).toBe(5);
    expect(countWords("We can’t go.")).toBe(3);
  });
  it("counts numbers and dotted abbreviations as one word", () => {
    expect(countWords("It costs 3.5 dollars in the U.S. now.")).toBe(8);
    expect(countWords("at 7 p.m. e.g. today")).toBe(5);
  });
  it("ignores Korean", () => {
    expect(countWords("점심시간 늘리기 longer lunch")).toBe(2);
  });
});

describe("splitSentences", () => {
  it("splits on . ? ! and trims", () => {
    expect(splitSentences("  I like it. Do you?  Yes!  ")).toEqual(["I like it.", "Do you?", "Yes!"]);
  });
  it("keeps abbreviations and decimals together", () => {
    expect(splitSentences("Mr. Kim is here. He paid 3.5 dollars, e.g. a lot. I.e. too much.")).toEqual([
      "Mr. Kim is here.",
      "He paid 3.5 dollars, e.g. a lot.",
      "I.e. too much.",
    ]);
    expect(splitSentences("Dr. Lee lives in the U.S. now. She likes it.")).toEqual(["Dr. Lee lives in the U.S. now.", "She likes it."]);
  });
  it("splits after a.m./U.S. only when a capital follows", () => {
    expect(splitSentences("I wake up at 7 a.m. Then I eat.")).toEqual(["I wake up at 7 a.m.", "Then I eat."]);
  });
  it("handles quotes after the end mark", () => {
    expect(splitSentences('He said "Stop." Then he left. "Why?" I asked.')).toEqual(['He said "Stop."', "Then he left.", '"Why?"', "I asked."]);
  });
  it("splits on line breaks (greeting lines) and keeps unfinished last sentence", () => {
    expect(splitSentences("Dear Principal,\n\nI want more time. We only have")).toEqual(["Dear Principal,", "I want more time.", "We only have"]);
  });
  it("splits a missing space before a capital (school.And)", () => {
    expect(splitSentences("I like school.And I like friends.")).toEqual(["I like school.", "And I like friends."]);
  });
  it("ellipsis splits only before a capital", () => {
    expect(splitSentences("I was... tired. Wait... What?")).toEqual(["I was... tired.", "Wait...", "What?"]);
  });
  it("every sentence is an exact substring of the original", () => {
    const t = "Dear Principal,\n\nMy name is Mina.  I am in class 3!\n\nThanks.";
    for (const s of splitSentences(t)) expect(t.includes(s)).toBe(true);
  });
});

describe("normalizeForMatch / similarity", () => {
  it("normalises case, quotes, punctuation and spaces", () => {
    expect(normalizeForMatch("  I DON’T  like it!! ")).toBe("i don't like it");
    expect(normalizeForMatch("“Hello,” she said.")).toBe("hello she said");
    expect(normalizeForMatch("'quoted' word")).toBe("quoted word");
  });
  it("token Jaccard and edit ratio", () => {
    expect(tokenJaccard("a b c", "a b c")).toBe(1);
    expect(tokenJaccard("a b", "c d")).toBe(0);
    expect(tokenEditRatio("many student feel tired", "many students feel tired")).toBeCloseTo(0.25);
    expect(tokenEditRatio("", "")).toBe(0);
  });
});

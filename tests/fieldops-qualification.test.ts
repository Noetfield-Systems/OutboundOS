import { test, expect } from "bun:test";
import { isQualifiedContact } from "../server/fieldops";

test("a booked or held meeting stage is not itself qualification evidence",()=>{
  expect(isQualifiedContact({status:"meeting",outcome:"booked"})).toBe(false);
  expect(isQualifiedContact({status:"meeting",outcome:"pending"})).toBe(false);
});

test("only explicit qualification or an established won state counts",()=>{
  expect(isQualifiedContact({status:"qualified"})).toBe(true);
  expect(isQualifiedContact({status:"new",outcome:"qualified"})).toBe(true);
  expect(isQualifiedContact({status:"won"})).toBe(true);
  expect(isQualifiedContact({status:"new",outcome:"booked"})).toBe(false);
});

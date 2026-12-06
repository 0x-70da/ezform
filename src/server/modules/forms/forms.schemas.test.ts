import { describe, expect, it } from "vitest";
import {
  createFormSchema,
  listFormsSchema,
  updateFormSchema,
} from "./forms.schemas";

describe("forms input schemas", () => {
  it("normalizes title, optional description, and slug", () => {
    expect(
      createFormSchema.parse({
        title: "  Contact  ",
        description: "  Send a note ",
        slug: "CONTACT-US",
      }),
    ).toEqual({
      title: "Contact",
      description: "Send a note",
      slug: "contact-us",
    });
    expect(
      createFormSchema.parse({ title: "Contact", description: " ", slug: "" })
        .description,
    ).toBeNull();
  });

  it("rejects invalid limits, controls, and slug formatting", () => {
    expect(
      createFormSchema.safeParse({ title: " ", description: "", slug: "a--b" })
        .success,
    ).toBe(false);
    expect(
      createFormSchema.safeParse({
        title: `a${"x".repeat(120)}`,
        description: "",
        slug: "ok",
      }).success,
    ).toBe(false);
    expect(
      updateFormSchema.safeParse({ title: "Title", description: "", slug: "" })
        .success,
    ).toBe(false);
  });

  it("bounds list filters and supplies stable defaults", () => {
    expect(listFormsSchema.parse({})).toEqual({
      query: "",
      status: "active",
      page: 1,
    });
    expect(listFormsSchema.safeParse({ page: 0 }).success).toBe(false);
    expect(listFormsSchema.safeParse({ status: "published" }).success).toBe(
      false,
    );
  });
});

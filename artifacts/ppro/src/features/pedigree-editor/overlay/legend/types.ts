export interface LegendEntry {
  key: string;
  label: string;
}

/** Legend entries grouped into the four columns of the publication legend. */
export interface LegendCategories {
  shapes: LegendEntry[];
  status: LegendEntry[];
  shading: LegendEntry[];
  relations: LegendEntry[];
}

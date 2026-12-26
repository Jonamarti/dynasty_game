import { describe, expect, it } from 'vitest';
import { BUILDINGS, Building } from '../entities/Building.ts';
import { projectBackerCoverage, projectBackerCoverageRaw, projectCrewWithinLimit } from '../../../tools/simcheck.ts';

describe('construction checks', () => {
  it('fails when an unbacked project attracts more than its sponsor', () => {
    const site = {
      first200Workers: new Set<number>([1, 2]),
      backers: [],
      first200Ordered: new Set<number>(),
    };

    expect(projectCrewWithinLimit(site)).toBe(false);
  });

  it('counts backers and ordered contributors against the crew limit', () => {
    const site = {
      first200Workers: new Set([1, 2, 3]),
      backers: [2],
      first200Ordered: new Set([3]),
    };

    expect(projectCrewWithinLimit(site)).toBe(true);
  });

  it('measures backers on finished planner projects, excluding player sites', () => {
    const coverage = projectBackerCoverage([
      { complete: true, playerPlaced: false, backers: [2], def: BUILDINGS.mud_hut! },
      { complete: true, playerPlaced: false, backers: [], def: BUILDINGS.mud_hut! },
      { complete: true, playerPlaced: true, backers: [], def: BUILDINGS.mud_hut! },
      { complete: false, playerPlaced: false, backers: [], def: BUILDINGS.mud_hut! },
    ]);

    expect(coverage).toEqual({ backed: 1, total: 2, ratio: 0.5 });
    expect(coverage.ratio).toBeLessThan(0.7);
  });

  it('does not count already-complete household furniture as unbacked collective projects', () => {
    const projects = Array.from({ length: 15 }, (_, i) => {
      const site = new Building(BUILDINGS.mud_hut!, i, 0, 0);
      site.complete = true;
      if (i < 13) site.backers.push(2);
      return site;
    });
    const fixtures = ['bedding', 'rug', 'bedding', 'bedding', 'bedding'].map((kind, i) => {
      const fixture = new Building(BUILDINGS[kind]!, i, 0, 0);
      fixture.hostId = projects[0]!.id;
      fixture.sponsorId = 1;
      expect(fixture.complete).toBe(true);
      expect(fixture.backers).toHaveLength(0);
      return fixture;
    });
    expect(projectBackerCoverage([...projects, ...fixtures])).toEqual({ backed: 13, total: 15, ratio: 13 / 15 });
    expect(projectBackerCoverageRaw([...projects, ...fixtures])).toEqual({ backed: 13, total: 20, ratio: 13 / 20 });
  });

  it('keeps indoor constructed stations in the denominator, even when they have a host', () => {
    const station = new Building(BUILDINGS.quern!, 0, 0, 0);
    station.complete = true;
    station.hostId = 1;
    const bedding = new Building(BUILDINGS.bedding!, 0, 0, 0);
    bedding.hostId = 1;
    expect(projectBackerCoverage([station, bedding])).toEqual({ backed: 0, total: 1, ratio: 0 });
    expect(projectBackerCoverage([bedding])).toEqual({ backed: 0, total: 0, ratio: 0 });
    expect(projectBackerCoverageRaw([bedding])).toEqual({ backed: 0, total: 1, ratio: 0 });
  });
});

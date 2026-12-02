/** Shared eligibility for work, tribute and raid orders; no authority or RNG. */
import type { Person } from '../entities/Person.ts';

/**
 * Whether somebody is in a state to be given an order at all, before any
 * question of whether they would obey it.
 *
 * These are the conditions that keep an order from being a death sentence,
 * and they were `directTo`'s until `considerRaid` needed exactly the same
 * four. Extracted rather than copied for the reason `AGENTS.md` gives:
 * needing to be within earshot, not already under orders, not a child and
 * not already in trouble are one idea, and two copies of it would drift the
 * first time one was adjusted — which, for a raid, would mean a chief
 * sending a thirsty man sixty tiles into a rival camp because somebody
 * retuned the building numbers and not these.
 */
export function fitForOrders(leader: Person, member: Person): boolean {
  if (member.id === leader.id || member.isChild) return false;
  if (member.order !== null) return false;
  if (!fitToTravel(member)) return false;
  return leader.distanceTo(member) <= 24;
}

/**
 * Nobody is sent anywhere while they are hungry, thirsty or cold; an order
 * that would kill the person obeying it is not authority, it is a bug.
 *
 * Split out of `fitForOrders` because a chief sending themselves is the one
 * caller that has to skip every *other* condition in it — they are their own
 * leader, they are standing where they are standing — and must not skip this
 * one. A chief who walks sixty tiles into a rival camp on an empty stomach
 * is the same bug with a hat on.
 */
export function fitToTravel(person: Person): boolean {
  return person.needs.hunger <= 45 && person.needs.thirst <= 40 && person.needs.cold <= 45;
}

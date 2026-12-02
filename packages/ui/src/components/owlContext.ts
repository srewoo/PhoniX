import { createContext, useContext } from 'react';
import type { OWL_COLOURS } from '@phonix/core';

export type OwlColour = (typeof OWL_COLOURS)[number];

/** The child's owl colour, so the owl can react inside games without every game knowing the profile. */
export const OwlColourContext = createContext<OwlColour>('peach');
export const useOwlColour = (): OwlColour => useContext(OwlColourContext);

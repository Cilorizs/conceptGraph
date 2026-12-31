import type { ConfigurationId, SavedConfiguration } from '$lib/configurations';
import type { Configuration } from './Configuration';
import { FlatConfiguration } from './FlatConfiguration';
import { GroupsConfiguration } from './GroupsConfiguration';
import { SpaceConfiguration } from './SpaceConfiguration';

const classes: Record<ConfigurationId, new (id: ConfigurationId, saved?: SavedConfiguration) => Configuration> = {
    '2d': FlatConfiguration,
    '3d': SpaceConfiguration,
    groups: GroupsConfiguration
};

export const createConfiguration = (id: ConfigurationId, saved?: SavedConfiguration) => new classes[id](id, saved);

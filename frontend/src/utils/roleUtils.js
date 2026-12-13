export const getUserRoles = (user) => {
    if (!user) return [];
    const roles = new Set();
    if (Array.isArray(user.roles)) {
        user.roles.forEach((r) => {
            if (r) roles.add(r);
        });
    }
    if (user.role) {
        roles.add(user.role);
    }
    return Array.from(roles);
};

export const hasRole = (user, ...allowedRoles) => {
    const flatAllowed = allowedRoles.flat();
    const userRoles = getUserRoles(user);
    return flatAllowed.some((r) => userRoles.includes(r));
};

export const hasOnlyRoles = (user, ...allowedRoles) => {
    const flatAllowed = allowedRoles.flat();
    const userRoles = getUserRoles(user);
    return userRoles.length > 0 && userRoles.every((r) => flatAllowed.includes(r));
};

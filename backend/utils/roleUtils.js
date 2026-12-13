const getUserRoles = (user) => {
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

const hasRole = (user, ...allowedRoles) => {
    const flatAllowed = allowedRoles.flat();
    const userRoles = getUserRoles(user);
    return flatAllowed.some((r) => userRoles.includes(r));
};

const normalizeRolesInput = (roles, role) => {
    const list = [];
    if (Array.isArray(roles)) {
        roles.forEach((r) => {
            if (typeof r === 'string' && r.trim() && !list.includes(r.trim())) {
                list.push(r.trim());
            }
        });
    }
    if (typeof role === 'string' && role.trim() && !list.includes(role.trim())) {
        list.unshift(role.trim());
    }
    return list;
};

module.exports = {
    getUserRoles,
    hasRole,
    normalizeRolesInput,
};

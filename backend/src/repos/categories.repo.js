const { prisma } = require('../config/db');

const buildDynamicWhere = (filters = {}) => {
  const where = {};

  if (typeof filters.isActive === 'boolean') {
    where.isActive = filters.isActive;
  }

  if (filters.rootOnly) {
    where.OR = [
      { parentId: null },
      { parentId: { isSet: false } },
    ];
  } else if (filters.parentId) {
    where.parentId = filters.parentId;
  }

  if (filters.search) {
    const searchCondition = {
      OR: [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { slug: { contains: filters.search, mode: 'insensitive' } }
      ]
    };
    if (where.OR) {
      where.AND = [{ OR: where.OR }, searchCondition];
      delete where.OR;
    } else {
      where.OR = searchCondition.OR;
    }
  }

  return where;
};

const findAll = async (options = {}) => {
  const isOptionsObj = options && ('filters' in options || 'sortBy' in options || 'order' in options);
  const filters = isOptionsObj ? (options.filters || {}) : options;
  const sortBy = isOptionsObj && options.sortBy ? options.sortBy : 'name';
  const order = isOptionsObj && options.order ? options.order : 'asc';
  const skip = isOptionsObj ? options.skip : undefined;
  const take = isOptionsObj ? options.take : undefined;

  const where = buildDynamicWhere(filters);

  const queryOptions = {
    where,
    include: {
      parent: {
        select: { id: true, name: true, slug: true }
      },
      children: {
        select: { id: true, name: true, slug: true, isActive: true }
      },
      _count: {
        select: { products: true }
      }
    },
    orderBy: { [sortBy]: order }
  };

  if (skip !== undefined) queryOptions.skip = Number(skip);
  if (take !== undefined) queryOptions.take = Number(take);

  return prisma.category.findMany(queryOptions);
};

const findById = async (id) => {
  return prisma.category.findUnique({
    where: { id },
    include: {
      parent: {
        select: { id: true, name: true, slug: true }
      },
      children: {
        select: { id: true, name: true, slug: true, isActive: true }
      },
      _count: {
        select: { products: true }
      }
    }
  });
};

const findBySlug = async (slug) => {
  return prisma.category.findUnique({
    where: { slug },
    include: {
      parent: {
        select: { id: true, name: true, slug: true }
      },
      children: {
        select: { id: true, name: true, slug: true, isActive: true }
      },
      _count: {
        select: { products: true }
      }
    }
  });
};

const create = async (data) => {
  return prisma.category.create({
    data,
    include: {
      parent: {
        select: { id: true, name: true, slug: true }
      },
      children: true,
      _count: {
        select: { products: true }
      }
    }
  });
};

const update = async (id, data) => {
  return prisma.category.update({
    where: { id },
    data,
    include: {
      parent: {
        select: { id: true, name: true, slug: true }
      },
      children: true,
      _count: {
        select: { products: true }
      }
    }
  });
};

const remove = async (id) => {
  return prisma.category.delete({
    where: { id }
  });
};

const findTree = async (activeOnly = true) => {
  const all = await prisma.category.findMany({
    where: activeOnly ? { isActive: true } : {},
    include: {
      _count: {
        select: { products: true }
      }
    },
    orderBy: { name: 'asc' }
  });

  const byId = new Map();
  for (const cat of all) {
    byId.set(cat.id, { ...cat, children: [] });
  }

  const roots = [];
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId).children.push(node);
    } else if (!node.parentId) {
      roots.push(node);
    }
  }

  return roots;
};

const getDescendantIds = async (categoryIdOrSlug) => {
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(categoryIdOrSlug);
  const all = await prisma.category.findMany({
    select: { id: true, slug: true, name: true, parentId: true }
  });

  const target = all.find((c) =>
    isObjectId
      ? c.id === categoryIdOrSlug
      : c.slug.toLowerCase() === categoryIdOrSlug.toLowerCase() ||
        c.name.toLowerCase() === categoryIdOrSlug.toLowerCase()
  );

  if (!target) return [];

  const result = new Set([target.id]);
  let added = true;
  while (added) {
    added = false;
    for (const c of all) {
      if (c.parentId && result.has(c.parentId) && !result.has(c.id)) {
        result.add(c.id);
        added = true;
      }
    }
  }

  return Array.from(result);
};

module.exports = {
  findAll,
  findTree,
  getDescendantIds,
  findById,
  findBySlug,
  create,
  update,
  remove
};


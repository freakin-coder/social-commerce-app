const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 30 },
    password: { type: String, required: true, minlength: 6, select: false },
    displayName: { type: String, trim: true, maxlength: 60, default: '' },
    bio: { type: String, maxlength: 300, default: '' },
    avatarUrl: { type: String, default: '' },
    website: { type: String, maxlength: 200, default: '' },
    // Optional industry/niche, e.g. cosmetics, fitness, fashion, food, marketplace
    category: { type: String, maxlength: 40, default: '' },
    role: { type: String, enum: ['user', 'creator', 'seller'], default: 'user' },
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    postsCount: { type: Number, default: 0 },
    lastSeenAt: { type: Date },
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpiresAt: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.index({ username: 'text', displayName: 'text' });

userSchema.pre('save', async function hashPassword() {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    username: this.username,
    displayName: this.displayName,
    bio: this.bio,
    avatarUrl: this.avatarUrl,
    website: this.website,
    category: this.category,
    role: this.role,
    followersCount: this.followersCount,
    followingCount: this.followingCount,
    postsCount: this.postsCount,
    lastSeenAt: this.lastSeenAt,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);

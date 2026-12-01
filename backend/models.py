from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, DateTime

from database import Base


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True)
    image_path = Column(String, nullable=False)
    category = Column(String, nullable=False)  # top/bottom/footwear/outerwear/dress/accessory
    subcategory = Column(String, nullable=True)
    primary_color = Column(String, nullable=True)
    secondary_color = Column(String, nullable=True)
    pattern = Column(String, nullable=True)  # solid/striped/checked/printed/floral/other
    style_tags = Column(String, nullable=True)  # comma-separated: casual,office,party,...
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc), nullable=False
    )


class SavedOutfit(Base):
    """An outfit the user chose to keep. Item ids are stored as '3,7,12'
    (no foreign key), so deleting an item never breaks a saved outfit."""

    __tablename__ = "saved_outfits"

    id = Column(Integer, primary_key=True, index=True)
    occasion = Column(String, nullable=False)
    item_ids = Column(String, nullable=False)  # comma-separated, sorted
    rationale = Column(String, nullable=True)
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc), nullable=False
    )
